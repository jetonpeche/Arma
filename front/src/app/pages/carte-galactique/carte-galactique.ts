import { ChangeDetectionStrategy, Component, computed, effect, HostListener, inject, OnDestroy, OnInit, signal, viewChild } from '@angular/core';
import { EUrl } from '@enums/EUrl';
import { Droit } from '@models/DroitGroupe';
import { PlaneteConnecter, PlaneteOrigine, PlaneteOrigineRequete } from '@models/PlaneteOrigine';
import { Systeme, SystemeConnecter } from '@models/Systeme';
import { AuthentificationService } from '@services/AuthentificationService';
import { PlaneteService } from '@services/PlaneteService';
import { SystemeService } from '@services/SystemeService';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { UpperCasePipe } from '@angular/common';
import { MatTooltipModule } from '@angular/material/tooltip';
import { SnackBarService } from '@services/SnackBarService';
import { MatMenuModule, MatMenuTrigger } from '@angular/material/menu';
import { EStatusPlanete, ETypePlanete, EAppartenancePlanete } from '@enums/EStatusPlanete';
import { MatDialog } from '@angular/material/dialog';
import { AjouterModifierPlaneteOrigine } from '@modals/ajouter-modifier-planete-origine/ajouter-modifier-planete-origine';
import { AjouterModifierSysteme } from '@modals/ajouter-modifier-systeme/ajouter-modifier-systeme';
import { DialogConfirmationService } from '@services/DialogConfirmationService';
import { ModalDistanceConnexion } from './modal-distance-connexion/modal-distance-connexion';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { FormsModule } from '@angular/forms';
import { ElementRef } from '@angular/core';
import { SecteurService } from '@services/SecteurService';
import { Secteur, SecteurSynchroniser } from '@models/Secteur';
import { AjouterModifierSecteur } from '@modals/ajouter-modifier-secteur/ajouter-modifier-secteur';
import { MatSelectModule } from '@angular/material/select';
import { CarteGalactiquePixi, MacroSystemeExtra, MicroPlaneteExtra, RouteVisuelle, SecteurCentreVisuel } from './carte-galactique-pixi';
import { VaisseauService } from '@services/VaisseauService';
import { HistoriqueCampagneService } from '@services/HistoriqueCampagneService';
import { VaisseauPosseder } from '@models/VaisseauPosseder';
import { Router } from '@angular/router';

type OutilEdition = 'main' | 'pinceau' | 'gomme' | 'orbite' | 'orbite-ronde' | 'orbite-decalage' | 'ceinture' | 'ceinture-ronde' | 'densite' | 'amas';

@Component({
  selector: 'app-carte-galactique',
  imports: [MatSelectModule, FormsModule, MatFormFieldModule, MatInputModule, MatAutocompleteModule, MatMenuModule, MatTooltipModule, MatIconModule, MatButtonModule, UpperCasePipe],
  templateUrl: './carte-galactique.html',
  styleUrl: './carte-galactique.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CarteGalactique implements OnInit, OnDestroy
{
    protected listeSysteme = signal<Systeme[]>([]);
    protected listePlanete = signal<PlaneteOrigine[]>([]);
    protected listeSecteur = signal<Secteur[]>([]);
    protected listeSystemeConnexion = signal<SystemeConnecter[]>([]);
    protected listePlaneteConnexion = signal<PlaneteConnecter[]>([]);
    protected droit: Droit;
    protected droitGroupe = inject(AuthentificationService).droitGroupe;
    protected afficherLegende = signal<boolean>(false);

    // --- MOTEUR PAN & ZOOM ---
    protected echelle = signal<number>(1);
    protected panX = signal<number>(0);
    protected panY = signal<number>(0);
    protected isDragging = signal<boolean>(false);

    protected viewport = viewChild.required<ElementRef>('viewport');
    protected pixiContainer = viewChild.required<ElementRef<HTMLElement>>('pixiContainer');
    protected minimapCanvas = viewChild<ElementRef<HTMLCanvasElement>>('minimapCanvas');
    private pixiEngine: CarteGalactiquePixi | null = null;
    private pixiPret = signal<boolean>(false);

    protected listeVaisseauEnReparation = signal<VaisseauPosseder[]>([]);
    protected resumeRapportsPlanete = signal<Map<number, number>>(new Map());
    protected filtreFaction = signal<EAppartenancePlanete | null>(null);
    protected filtreStatut = signal<EStatusPlanete | null>(null);
    protected modeItineraire = signal<boolean>(false);
    protected itineraireDepartId = signal<number | null>(null);
    protected itineraireResultat = signal<{ sauts: number; distanceTotale: number; routes: RouteVisuelle[] } | null>(null);
    protected estPleinEcran = signal<boolean>(false);
    protected readonly eAppartenancePlanete = EAppartenancePlanete;
    protected rechercheSysteme = signal<string>("");
    protected rechercheAstre = signal<string>("");
    protected indexOrbiteEdition = signal<number | null>(null);

    // --- MENU CONTEXTUEL ---
    protected contextMenuTrigger = viewChild.required(MatMenuTrigger);
    protected clicX = signal<number>(0);
    protected clicY = signal<number>(0);
    protected planeteCibleMenu = signal<PlaneteOrigine>(null);
    protected systemeCibleMenu = signal<Systeme>(null);

    protected eTypePlanete = ETypePlanete;
    protected eStatusPlanete = EStatusPlanete;

    // Position de l'ancre invisible sur l'écran
    protected contextMenuPosition = { x: '0px', y: '0px' };
    protected astreSelectionneDetails = signal<any | null>(null);

    protected modeEdition = signal<boolean>(false);
    protected planeteEditionOrbite = signal<PlaneteOrigine | null>(null);
    protected systemeActif = signal<Systeme | null>(null);
    protected systemeSelectionneRoute = signal<Systeme | null>(null);
    protected planeteSelectionneRoute = signal<PlaneteOrigine | null>(null);

    // --- MENU PEINTURE ---
    protected outilActif = signal<OutilEdition>('main');
    protected secteurActifId = signal<number | null>(null);
    protected verrouFrontiere = signal<boolean>(true);
    protected estEnTrainDePeindre = signal<boolean>(false);
    protected densitePinceau = signal<number>(2);

    protected archiveSecteurs = new Map<string, number>(); 
    protected brouillonSecteurs = signal<Map<string, number>>(new Map()); 

    // --- MOTEUR DE NAVIGATION FLUIDE ---
    private propulseursActifs = { ArrowUp: false, ArrowDown: false, ArrowLeft: false, ArrowRight: false };
    private boucleAnimation: number | null = null;
    private vitesseNavigation = 20;

    // --- MOTEUR EDGE SCROLLING (Nouveau) ---
    private margeScrollEdge = 30; // Distance en pixels pour déclencher le défilement
    private vitesseEdgeScroll = 10;
    private scrollDirectionX = 0;
    private scrollDirectionY = 0;
    private derniereSourisX = 0;
    private derniereSourisY = 0;
    private boucleEdgeScroll: number | null = null;
    
    private startDragX = 0;
    private startDragY = 0;
    private pinchStartDist: number | null = null;
    private pinchStartScale = 1;
    private readonly TAILLE_CASE = 100;
    private readonly estMobile = window.innerWidth <= 800;
    private cacheRoches = new Map<string, any[]>();

    private planeteServ = inject(PlaneteService);
    private systemeServ = inject(SystemeService);
    private secteurServ = inject(SecteurService);
    private vaisseauServ = inject(VaisseauService);
    private histoCampagneServ = inject(HistoriqueCampagneService);
    private router = inject(Router);
    private authServ = inject(AuthentificationService);
    private snackBarServ = inject(SnackBarService);
    private dialogConfirmationServ = inject(DialogConfirmationService);
    private dialog = inject(MatDialog);

    protected routesSystemes = computed(() => this.GenererLignesSpatiales(this.listeSysteme(), this.listeSystemeConnexion(), 'idSystemeA', 'idSystemeB'));
    protected routesPlanetes = computed(() => this.GenererLignesSpatiales(this.listePlanete(), this.listePlaneteConnexion(), 'idPlaneteA', 'idPlaneteB'));
    protected systemesFiltres = computed(() => 
    {
        const terme = this.rechercheSysteme()?.toLowerCase().trim();
        const systemes = this.listeSysteme();

        if (!terme) 
            return systemes;

        return systemes.filter(s => s.nom.toLowerCase().includes(terme));
    });

    protected astresFiltres = computed(() => 
    {
        const terme = this.rechercheAstre()?.toLowerCase().trim();
        const astresValides = this.listePlanete().filter(a => a.statut != EStatusPlanete.RocheSpatial);

        if (!terme) 
            return astresValides; 

        return astresValides.filter(a => a.nom.toLowerCase().includes(terme));
    });

    protected cellulesPeintes = computed(() => 
    {
        const cellules = [];
        this.brouillonSecteurs().forEach((idSecteur, cle) => {
            const [x, y] = cle.split('-').map(Number);
            cellules.push({ cle, x, y, idSecteur });
        });

        return cellules;
    });

    constructor()
    {
        effect(() =>
        {
            if (!this.pixiPret() || !this.pixiEngine)
                return;

            const sysActif = this.systemeActif();
            const cellules = this.cellulesPeintes();
            const secteurs = this.listeSecteur();

            if (!sysActif)
            {
                const centres = this.CalculerCentresSecteurs(cellules, secteurs);
                const macroExtras = this.ConstruireMacroExtras();
                this.pixiEngine.mettreAJourSecteurs(
                    cellules.map(c => ({
                        cle: c.cle,
                        x: c.x,
                        y: c.y,
                        couleur: secteurs.find(s => s.id == c.idSecteur)?.couleurHexa || 'transparent'
                    })),
                    centres
                );
                this.pixiEngine.mettreAJourRoutes(this.routesSystemes(), false);
                this.pixiEngine.mettreAJourVueMacro(this.listeSysteme(), this.systemeSelectionneRoute()?.id ?? null, macroExtras);
            }
            else
            {
                const microExtras = this.ConstruireMicroExtras();
                this.pixiEngine.mettreAJourSecteurs([], []);
                this.pixiEngine.mettreAJourRoutes(this.routesPlanetes(), true);
                this.pixiEngine.mettreAJourVueMicro(
                    this.listePlanete(),
                    this.planeteSelectionneRoute()?.id ?? null,
                    this.astreSelectionneDetails()?.id ?? null,
                    microExtras
                );
            }

            this.pixiEngine.mettreAJourCheminSurligne(this.itineraireResultat()?.routes ?? []);
            this.DessinerMinimap();
        });
    }

    ngOnInit(): void 
    {
        this.droit = this.authServ.RecupererDroit(EUrl.PlaneteOrigine);

        this.ListerSysteme();
        this.ListerSecteur();
        this.ListerPlaneteConnexion();
        this.vaisseauServ.ListerPosseder().subscribe({
            next: (retour) => this.listeVaisseauEnReparation.set(retour.filter(v => v.idPlaneteReparation !== null))
        });
        this.histoCampagneServ.ListerResumePlanete().subscribe({
            next: (retour) =>
            {
                const map = new Map<number, number>();
                for (const item of retour)
                    map.set(item.idPlanete, item.nbRapport);
                this.resumeRapportsPlanete.set(map);
            }
        });
        this.InitialiserPixi();
    }

    ngOnDestroy(): void 
    {
        if (this.boucleAnimation)
            cancelAnimationFrame(this.boucleAnimation);

        this.pixiEngine?.destroy();
    }

    private async InitialiserPixi(): Promise<void>
    {
        this.pixiEngine = new CarteGalactiquePixi(this.pixiContainer().nativeElement, {
            onCameraChange: (panX, panY, echelle) =>
            {
                this.panX.set(panX);
                this.panY.set(panY);
                this.echelle.set(echelle);
                this.DessinerMinimap();
            },
            onClicSysteme: (systeme) => this.GererClicSysteme(systeme),
            onClicPlanete: (planete) => this.GererClicPlanete(planete),
            onDeplacerAstre: (astre, typeAstre, newX, newY) => this.DeplacerAstrePixi(astre, typeAstre, newX, newY),
            onDebutEditionOrbite: (planete) => this.DemarrerEditionOrbite(planete),
            onClicOrbite: (event, planete, index) => this.InteragirAvecOrbite(event, planete, index),
            onClicVide: () => {},
            onContextMenu: () => {},
            peutDragAstre: () => this.modeEdition() && this.outilActif() === 'main',
            estEnEditionOrbite: () => this.planeteEditionOrbite() !== null,
            estOutilOrbite: () => ["orbite", "orbite-ronde", "orbite-decalage", "ceinture", "ceinture-ronde"].includes(this.outilActif()),
            estModeEdition: () => this.modeEdition(),
            getCouleurAppartenance: (appartenance) => this.ObtenirCouleurAppartenance(appartenance),
            genererRochesCluster: (id, densite) => this.GenererRochesCluster(id, densite),
            genererRocheCeinture: (ox, oy, densite) => this.GenererRocheCeinture(ox, oy, densite)
        });

        await this.pixiEngine.init();
        this.pixiEngine.setCamera(this.panX(), this.panY(), this.echelle(), false);
        this.pixiPret.set(true);
    }
    
    // Zoom à la molette
    @HostListener('wheel', ['$event'])
    onWheel(event: WheelEvent): void 
    {
        const viewport = (event.target as HTMLElement).closest('.galactic-viewport') as HTMLElement;
        
        if (viewport) 
        {
            event.preventDefault();
            
            const oldScale = this.echelle();
            const factor = event.deltaY > 0 ? 0.88 : 1.12;
            const newScale = Math.min(Math.max(0.15, oldScale * factor), 3);

            // Si l'échelle n'a pas changé (on est au zoom minimum ou maximum), on ne fait rien
            if (oldScale == newScale) 
                return;

            // 1. On récupère la position de la souris par rapport à l'écran du radar
            const rect = viewport.getBoundingClientRect();
            const mouseX = event.clientX - rect.left;
            const mouseY = event.clientY - rect.top;

            // 2. Calcul du nouveau décalage (Pan) pour garder le point sous la souris intact
            const newPanX = mouseX - ((mouseX - this.panX()) / oldScale) * newScale;
            const newPanY = mouseY - ((mouseY - this.panY()) / oldScale) * newScale;

            // 3. Application simultanée des nouvelles coordonnées
            this.echelle.set(newScale);
            this.panX.set(newPanX);
            this.panY.set(newPanY);
            this.pixiEngine?.setCamera(newPanX, newPanY, newScale, false);
        }
    }

    protected AfficherNomSysteme(systeme: Systeme): string 
    {
        return systeme ? systeme.nom.toUpperCase() : '';
    }

    protected AfficherNomAstre(astre: any): string 
    {
        return astre ? astre.nom.toUpperCase() : '';
    }

    protected ActiverOutilDensite(niveau: number): void 
    {
        this.densitePinceau.set(niveau);
        this.outilActif.set('densite');
    }

    protected ModifierSecteurActif(): void
    {
        const secteurActuel = this.listeSecteur().find(s => s.id == this.secteurActifId());
        
        if (secteurActuel)
            this.OuvrirModalAjouterModifierSecteur(secteurActuel);
    }
    
    protected NaviguerVersSysteme(systeme: Systeme): void 
    {
        if (!systeme) return;

        // 1. On quitte la vue système (si on y était)
        this.systemeActif.set(null);
        this.listePlanete.set([]);

        // 2. On fixe l'échelle à un niveau de zoom confortable (ex: 100%)
        const cibleEchelle = 1;
        this.echelle.set(cibleEchelle);

        // 3. Calcul du centre de l'écran radar
        const ecranRect = this.viewport().nativeElement.getBoundingClientRect();
        const ecranCentreX = ecranRect.width / 2;
        const ecranCentreY = ecranRect.height / 2;

        // 4. Calcul de la position du système en pixels sur la grille
        const systemePixelsX = (systeme.positionX - 1) * this.TAILLE_CASE + (this.TAILLE_CASE / 2);
        const systemePixelsY = (systeme.positionY - 1) * this.TAILLE_CASE + (this.TAILLE_CASE / 2);

        // 5. Compensation : on décale la carte pour que le système tombe pile au centre
        const targetPanX = ecranCentreX - (systemePixelsX * cibleEchelle);
        const targetPanY = ecranCentreY - (systemePixelsY * cibleEchelle);
        this.panX.set(targetPanX);
        this.panY.set(targetPanY);
        this.pixiEngine?.setCamera(targetPanX, targetPanY, cibleEchelle, true);

        // 6. Nettoyage de la barre de recherche
        this.rechercheSysteme.set("");
    }

    protected NaviguerVersAstre(astre: any): void 
    {
        if (!astre) 
            return;

        const cibleEchelle = 1.5; 
        this.echelle.set(cibleEchelle);

        // 2. Calcul du centre de l'écran radar
        const ecranRect = this.viewport().nativeElement.getBoundingClientRect();
        const ecranCentreX = ecranRect.width / 2;
        const ecranCentreY = ecranRect.height / 2;

        // 3. Calcul de la position de l'astre en pixels sur la grille
        const astrePixelsX = (astre.positionX - 1) * this.TAILLE_CASE + (this.TAILLE_CASE / 2);
        const astrePixelsY = (astre.positionY - 1) * this.TAILLE_CASE + (this.TAILLE_CASE / 2);

        // 4. Déplacement de la caméra
        const targetPanX = ecranCentreX - (astrePixelsX * cibleEchelle);
        const targetPanY = ecranCentreY - (astrePixelsY * cibleEchelle);
        this.panX.set(targetPanX);
        this.panY.set(targetPanY);
        this.pixiEngine?.setCamera(targetPanX, targetPanY, cibleEchelle, true);

        this.rechercheAstre.set("");
    }

    protected DeplacerAstrePixi(astre: any, typeAstre: 'systeme' | 'planete', newX: number, newY: number): void 
    {
        let collision = null;
        if (typeAstre === 'systeme') {
            collision = this.listeSysteme().find(s => s.id !== astre.id && s.positionX === newX && s.positionY === newY);
        } else {
            collision = this.listePlanete().find(p => p.id !== astre.id && p.positionX === newX && p.positionY === newY);
        }

        if (collision) {
            this.snackBarServ.Erreur(`Alerte de collision : Secteur occupé.`);
            return;
        }

        const service = typeAstre === 'systeme' ? this.systemeServ : this.planeteServ;
        const listeSignal = typeAstre === 'systeme' ? this.listeSysteme : this.listePlanete;

        service.ModifierPosition(astre.id, { positionX: newX, positionY: newY }).subscribe({
            next: () => {
                listeSignal.update(liste => {
                    const cible = liste.find(x => x.id === astre.id);
                    if (cible) { cible.positionX = newX; cible.positionY = newY; }
                    return [...liste];
                });
                this.CalculerOmbresStellaires();
            }
        });
    }

    private DemarrerEditionOrbite(planete: PlaneteOrigine): void
    {
        if (!this.modeEdition() || !this.systemeActif())
            return;

        this.planeteEditionOrbite.set(planete);
        if (!planete.listeOrbite)
            planete.listeOrbite = [];

        if (["orbite", "orbite-ronde", "ceinture", "ceinture-ronde"].includes(this.outilActif()))
        {
            const EST_CEINTURE = this.outilActif() == "ceinture" || this.outilActif() == "ceinture-ronde";

            planete.listeOrbite.push({
                orbiteX: 0,
                orbiteY: 0,
                orbiteAngle: 0,
                orbiteDecalageX: 0,
                orbiteDecalageY: 0,
                estCeintureAsteroide: EST_CEINTURE,
                densite: this.densitePinceau()
            });

            this.indexOrbiteEdition.set(planete.listeOrbite.length - 1);
        }
        else if (this.outilActif() === 'orbite-decalage')
        {
            if (planete.listeOrbite.length > 0)
                this.indexOrbiteEdition.set(planete.listeOrbite.length - 1);
            else
                this.planeteEditionOrbite.set(null);
        }
    }

    protected onMouseDown(event: MouseEvent | TouchEvent): void 
    {
        if (event instanceof MouseEvent && event.button !== 0) 
            return;

        if (typeof TouchEvent !== 'undefined' && event instanceof TouchEvent && event.touches.length === 2)
        {
            this.isDragging.set(false);
            const t1 = event.touches[0];
            const t2 = event.touches[1];
            this.pinchStartDist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
            this.pinchStartScale = this.echelle();
            return;
        }

        if (this.pixiEngine?.estEnDragNoeud() || this.planeteEditionOrbite() !== null)
            return;

        this.astreSelectionneDetails.set(null);
        const estClicDroit = event instanceof MouseEvent && event.button === 2;

        if (this.modeEdition() && this.systemeActif() && this.outilActif() === 'amas' && !estClicDroit) 
        {
            const clientX = event instanceof MouseEvent ? event.clientX : event.touches[0].clientX;
            const clientY = event instanceof MouseEvent ? event.clientY : event.touches[0].clientY;
            const { caseX, caseY } = this.pixiEngine!.screenToGrid(clientX, clientY);

            if (caseX >= 1 && caseX <= 100 && caseY >= 1 && caseY <= 100) 
            {
                const caseOccupee = this.listePlanete().find(p => p.positionX === caseX && p.positionY === caseY);
                
                if (!caseOccupee) 
                {
                    event.stopPropagation();

                    const nouvelAmas = {
                        nom: null,
                        idSysteme: this.systemeActif().id,
                        positionX: caseX,
                        positionY: caseY,
                        type: this.eTypePlanete.Asteroide,
                        statut: this.eStatusPlanete.RocheSpatial,
                        appartenance: EAppartenancePlanete.Neutre,
                        densite: this.densitePinceau(),
                        description: null,
                        estPlaneteOrigine: false,
                        peutReparerVaisseau: false,
                        listeIdVaisseauReparable: []
                    };

                    this.planeteServ.Ajouter(nouvelAmas).subscribe({
                        next: (retour) => 
                        {
                            const asteroide: PlaneteOrigine =
                            {
                                nom: null,
                                idSysteme: this.systemeActif().id,
                                positionX: nouvelAmas.positionX,
                                positionY: nouvelAmas.positionY,
                                type: nouvelAmas.type,
                                statut: nouvelAmas.statut,
                                appartenance: nouvelAmas.appartenance,
                                densite: this.densitePinceau(),
                                description: null,
                                estPlaneteOrigine: false,
                                peutReparerVaisseau: false,
                                listeIdVaisseauReparable: [],
                                id: retour,
                                listeOrbite: [],
                                nomFichier: null
                            }

                            this.listePlanete.update(liste => [...liste, asteroide]);
                            this.snackBarServ.Ok("Champ de débris déployé");
                        },
                        error: () => this.snackBarServ.Erreur("Échec du déploiement de l'amas.")
                    });
                    
                    return;
                }
            }
        }

        if (this.modeEdition() && !this.systemeActif() && this.outilActif() != 'main') 
        {
            if (!estClicDroit) 
            {
                this.estEnTrainDePeindre.set(true);
                this.AppliquerPeinture(event);
                return;
            }
        }

        this.isDragging.set(true);
        const clientX = event instanceof MouseEvent ? event.clientX : event.touches[0].clientX;
        const clientY = event instanceof MouseEvent ? event.clientY : event.touches[0].clientY;
        
        this.startDragX = clientX - this.panX();
        this.startDragY = clientY - this.panY();
    }

    // deplacement avec les flèches
    @HostListener('window:keydown', ['$event'])
    protected onKeyDown(event: KeyboardEvent): void 
    {
        const target = event.target as HTMLElement;
        if (target.tagName.toLowerCase() === 'input' || target.tagName.toLowerCase() === 'textarea') return;

        // Si la touche pressée fait partie de nos commandes directionnelles
        if (this.propulseursActifs.hasOwnProperty(event.key)) 
        {
            this.propulseursActifs[event.key as keyof typeof this.propulseursActifs] = true;
            event.preventDefault(); // Bloque le défilement de la page

            // On allume les moteurs si ce n'est pas déjà fait
            if (!this.boucleAnimation) {
                this.LancerMoteursCamera();
            }
        }
    }

    @HostListener('window:keyup', ['$event'])
    protected onKeyUp(event: KeyboardEvent): void 
    {
        if (this.propulseursActifs.hasOwnProperty(event.key)) 
        {
            this.propulseursActifs[event.key as keyof typeof this.propulseursActifs] = false;
            
            // Si toutes les touches sont relâchées, on coupe les propulseurs
            if (!this.propulseursActifs.ArrowUp && !this.propulseursActifs.ArrowDown && 
                !this.propulseursActifs.ArrowLeft && !this.propulseursActifs.ArrowRight) 
            {
                if (this.boucleAnimation) 
                {
                    cancelAnimationFrame(this.boucleAnimation);
                    this.boucleAnimation = null;
                }
            }
        }
    }

    protected ActiverDesactiverModeEdition(): void 
    {
        this.modeEdition.set(!this.modeEdition());
        this.outilActif.set('main');
        this.systemeSelectionneRoute.set(null);
        this.planeteSelectionneRoute.set(null);
        this.astreSelectionneDetails.set(null);
    }

    protected GererClicSysteme(systeme: Systeme): void 
    {
        if (!this.modeEdition()) 
        {
            if (this.modeItineraire())
            {
                this.GererSelectionItineraire(systeme.id, false);
                return;
            }
            this.systemeActif.set(systeme);
            this.ListerPlaneteSysteme(systeme.id);
            return;
        }

        if (this.outilActif() != 'main') 
            return;

        const cibleA = this.systemeSelectionneRoute();
        const cibleB = systeme.id;

        if (!cibleA) 
        {
            this.systemeSelectionneRoute.set(systeme);
        } 
        else if (cibleA.id == systeme.id) 
            this.systemeSelectionneRoute.set(null);

        else 
        { 
            // On cherche si la route existe déjà
            const routeExistante = this.listeSystemeConnexion().find( c => 
                (c.idSystemeA == cibleA.id && c.idSystemeB == cibleB) ||
                (c.idSystemeA == cibleB && c.idSystemeB == cibleA.id)
            );

            if (routeExistante) 
            {
                this.systemeServ.SupprimerConnexion({ idSystemeA: cibleA.id, idSystemeB: cibleB }).subscribe({
                    next: () =>
                    {
                        this.listeSystemeConnexion.update(liste =>
                            liste.filter(c => 
                                !( (c.idSystemeA === cibleA.id && c.idSystemeB === cibleB) || 
                                (c.idSystemeA === cibleB && c.idSystemeB === cibleA.id) )
                            )
                        );
                        
                        this.snackBarServ.Ok("Route stellaire détruite");
                    }
                });
            } 
            else 
            {
                const DIALOG_REF = this.dialog.open(ModalDistanceConnexion, {
                    width: "400px",
                    data: { nomCibleA: cibleA.nom, nomCibleB: systeme.nom }
                });

                DIALOG_REF.afterClosed().subscribe({
                    next: (distanceSaisie: string | null) => 
                    {   
                        // annuler
                        if (distanceSaisie === undefined || distanceSaisie === null) 
                        {
                            this.systemeSelectionneRoute.set(null);
                            return;
                        }

                        this.systemeServ.AjouterConnexion({ idSystemeA: cibleA.id, idSystemeB: cibleB, distance: distanceSaisie }).subscribe({
                            next: () =>
                            {
                                this.listeSystemeConnexion.update(liste => [
                                    ...liste, 
                                    { idSystemeA: cibleA.id, idSystemeB: cibleB, distance: distanceSaisie }
                                ]);

                                this.snackBarServ.Ok("Nouvelle route stellaire établie");
                                this.systemeSelectionneRoute.set(null);
                            },
                            error: () => this.systemeSelectionneRoute.set(null)
                        });
                    }
                });
            }

            // On libère la sélection pour la prochaine manœuvre
            this.systemeSelectionneRoute.set(null);
        }
    }

    protected GererClicPlanete(planete: PlaneteOrigine): void 
    {
        if (!this.modeEdition()) 
        {
            if (this.modeItineraire())
            {
                this.GererSelectionItineraire(planete.id, true);
                return;
            }
            this.astreSelectionneDetails.set(
                this.astreSelectionneDetails()?.id == planete.id ? null : planete
            );
            return;
        }

        if (this.outilActif() == 'densite' && planete.type === this.eTypePlanete.Asteroide) 
        {
            const ancienneCle = `cluster-eclate-${planete.id}-${planete.densite}`;
            this.cacheRoches.delete(ancienneCle);

            planete.densite = this.densitePinceau();
            this.listePlanete.update(liste => [...liste]);

            this.planeteServ.Modifier(planete.id, planete).subscribe({
                next: () => this.snackBarServ.Ok(`Amas calibré au niveau ${this.densitePinceau()}`)
            });

            return;
        }

        if (this.outilActif() != 'main') 
            return;

        const cibleA = this.planeteSelectionneRoute();
        const cibleB = planete.id;

        if (!cibleA) 
            this.planeteSelectionneRoute.set(planete);

        else if (cibleA.id == planete.id) 
            this.planeteSelectionneRoute.set(null);

        else 
        { 
            const routeExistante = this.listePlaneteConnexion().find( c => 
                (c.idPlaneteA === cibleA.id && c.idPlaneteB === cibleB) ||
                (c.idPlaneteA === cibleB && c.idPlaneteB === cibleA.id)
            );

            if (routeExistante) 
            {
                this.planeteServ.SupprimerConnexion({ idPlaneteA: cibleA.id, idPlaneteB: cibleB }).subscribe({
                    next: () =>
                    {
                        this.listePlaneteConnexion.update(liste =>
                            liste.filter(c => 
                                !( (c.idPlaneteA === cibleA.id && c.idPlaneteB === cibleB) || 
                                (c.idPlaneteA === cibleB && c.idPlaneteB === cibleA.id) )
                            )
                        );
                        
                        this.snackBarServ.Ok("Route planétaire détruite");
                    }
                });
            } 
            else 
            {
                const DIALOG_REF = this.dialog.open(ModalDistanceConnexion, {
                    width: "400px",
                    data: { nomCibleA: cibleA.nom, nomCibleB: planete.nom }
                });

                DIALOG_REF.afterClosed().subscribe({
                    next: (distanceSaisie: string | null) => 
                    {
                        // annuler
                        if (distanceSaisie === undefined || distanceSaisie === null) 
                        {
                            this.systemeSelectionneRoute.set(null);
                            return;
                        }

                        this.planeteServ.AjouterConnexion({ idPlaneteA: cibleA.id, idPlaneteB: cibleB, distance: distanceSaisie }).subscribe({
                            next: () =>
                            {
                                this.listePlaneteConnexion.update(liste => [
                                    ...liste, 
                                    { idPlaneteA: cibleA.id, idPlaneteB: cibleB, distance: distanceSaisie }
                                ]);
                                
                                this.snackBarServ.Ok("Nouvelle route planétaire établie");
                                this.planeteSelectionneRoute.set(null);
                            },
                            error: () => this.planeteSelectionneRoute.set(null)
                        });
                    }
                });
            }

            this.planeteSelectionneRoute.set(null);
        }
    }

    protected GenererRocheCeinture(orbiteX: number, orbiteY: number, densite: number | undefined): any[]
    {
        const cle = `statique-large-${orbiteX}-${orbiteY}-${densite}`;
        if (this.cacheRoches.has(cle)) return this.cacheRoches.get(cle)!;

        const roches = [];
        const rayonX = orbiteX / 2;
        const rayonY = (orbiteY || orbiteX) / 2;
        const perimetre = Math.PI * (rayonX + rayonY);
        
        let espacement = 35;
        let largeurCeinture = 15;
        let maxRoches = 450;
        
        if (densite == 2) 
        {
            espacement = 22;
            largeurCeinture = 25;
        } 
        else if (densite == 3) 
        {
            espacement = 10;
            largeurCeinture = 40;
            maxRoches = 650;
        }
        else if (densite == 4)
        {
            espacement = 6;
            largeurCeinture = 55;
            maxRoches = 1000;
        }
        else if (densite >= 5)
        {
            espacement = 4;
            largeurCeinture = 75;
            maxRoches = 1500;
        }
        
        let nombreRoches = Math.max(12, Math.min(Math.floor(perimetre / espacement), maxRoches));

        for (let i = 0; i < nombreRoches; i++) {
            const angle = (i / nombreRoches) * Math.PI * 2;
            
            const chaosX = Math.sin(i * 17.3) * largeurCeinture;
            const chaosY = Math.cos(i * 23.8) * largeurCeinture;
            
            const echelle = 0.4 + (Math.abs(Math.sin(i * 89.73)) * 0.8); 
            const rotation = (i * 73) % 360; 

            const x = Math.cos(angle) * rayonX + chaosX;
            const y = Math.sin(angle) * rayonY + chaosY;

            roches.push({ x, y, rotation, scale: echelle });
        }

        this.cacheRoches.set(cle, roches);
        return roches;
    }

    protected RetourVueGalactique(): void
    {
        this.modeEdition.set(false);
        this.outilActif.set('main');
        this.systemeActif.set(null);
        this.astreSelectionneDetails.set(null);
        this.filtreFaction.set(null);
        this.filtreStatut.set(null);
        this.AnnulerItineraire();
        this.RecentrerCarte();
        this.listePlanete.set([]);
        this.cacheRoches.clear();
    }

    protected BasculerModeItineraire(): void
    {
        if (this.modeItineraire())
            this.AnnulerItineraire();
        else
        {
            this.modeItineraire.set(true);
            this.itineraireDepartId.set(null);
            this.itineraireResultat.set(null);
        }
    }

    protected AnnulerItineraire(): void
    {
        this.modeItineraire.set(false);
        this.itineraireDepartId.set(null);
        this.itineraireResultat.set(null);
    }

    protected BasculerPleinEcran(): void
    {
        const elem = this.viewport().nativeElement.parentElement || this.viewport().nativeElement;
        if (!document.fullscreenElement)
        {
            elem.requestFullscreen?.().then(() => this.estPleinEcran.set(true)).catch(() => {});
        }
        else
        {
            document.exitFullscreen?.().then(() => this.estPleinEcran.set(false)).catch(() => {});
        }
    }

    protected VaisseauxSurPlanete(_idPlanete: number): VaisseauPosseder[]
    {
        return this.listeVaisseauEnReparation().filter(v => v.idPlaneteReparation === _idPlanete);
    }

    protected NbRapportsPlanete(_idPlanete: number): number
    {
        return this.resumeRapportsPlanete().get(_idPlanete) ?? 0;
    }

    protected OuvrirHistoriqueCampagne(): void
    {
        this.router.navigate(['/historique-campagne']);
    }

    protected OnMinimapClick(event: MouseEvent): void
    {
        const canvas = this.minimapCanvas()?.nativeElement;
        if (!canvas)
            return;

        const rect = canvas.getBoundingClientRect();
        const worldX = ((event.clientX - rect.left) / rect.width) * 10000;
        const worldY = ((event.clientY - rect.top) / rect.height) * 10000;

        const vRect = this.viewport().nativeElement.getBoundingClientRect();
        const scale = this.echelle();
        const newPanX = (vRect.width / 2) - worldX * scale;
        const newPanY = (vRect.height / 2) - worldY * scale;

        this.panX.set(newPanX);
        this.panY.set(newPanY);
        this.pixiEngine?.setCamera(newPanX, newPanY, scale, true);
    }

    private GererSelectionItineraire(idNoeud: number, estPlanete: boolean): void
    {
        const depart = this.itineraireDepartId();
        if (depart === null)
        {
            this.itineraireDepartId.set(idNoeud);
            this.itineraireResultat.set(null);
            return;
        }

        if (depart === idNoeud)
        {
            this.itineraireDepartId.set(null);
            this.itineraireResultat.set(null);
            return;
        }

        const noeuds = estPlanete ? this.listePlanete() : this.listeSysteme();
        const connexions = estPlanete ? this.listePlaneteConnexion() : this.listeSystemeConnexion();
        const cleA = estPlanete ? 'idPlaneteA' : 'idSystemeA';
        const cleB = estPlanete ? 'idPlaneteB' : 'idSystemeB';

        const adj = new Map<number, { voisin: number; distance: number }[]>();
        for (const c of connexions as any[])
        {
            const a = c[cleA];
            const b = c[cleB];
            const dist = Number.parseFloat(c.distance) || 1;
            if (!adj.has(a)) adj.set(a, []);
            if (!adj.has(b)) adj.set(b, []);
            adj.get(a)!.push({ voisin: b, distance: dist });
            adj.get(b)!.push({ voisin: a, distance: dist });
        }

        const prev = new Map<number, number>();
        const distMap = new Map<number, number>([[depart, 0]]);
        const visited = new Set<number>();
        const queue: number[] = [depart];

        while (queue.length > 0)
        {
            queue.sort((x, y) => (distMap.get(x) ?? Infinity) - (distMap.get(y) ?? Infinity));
            const u = queue.shift()!;
            if (u === idNoeud)
                break;
            if (visited.has(u))
                continue;
            visited.add(u);

            for (const edge of adj.get(u) ?? [])
            {
                const alt = (distMap.get(u) ?? Infinity) + edge.distance;
                if (alt < (distMap.get(edge.voisin) ?? Infinity))
                {
                    distMap.set(edge.voisin, alt);
                    prev.set(edge.voisin, u);
                    queue.push(edge.voisin);
                }
            }
        }

        if (!prev.has(idNoeud))
        {
            this.snackBarServ.Erreur("Aucune route spatiale ne relie ces deux points");
            this.itineraireDepartId.set(null);
            return;
        }

        const cheminIds: number[] = [];
        let curr: number | undefined = idNoeud;
        while (curr !== undefined)
        {
            cheminIds.unshift(curr);
            curr = prev.get(curr);
        }

        const routes: RouteVisuelle[] = [];
        for (let i = 0; i < cheminIds.length - 1; i++)
        {
            const a = noeuds.find(n => n.id === cheminIds[i]);
            const b = noeuds.find(n => n.id === cheminIds[i + 1]);
            if (a && b)
            {
                const x1 = (a.positionX - 1) * this.TAILLE_CASE + this.TAILLE_CASE / 2;
                const y1 = (a.positionY - 1) * this.TAILLE_CASE + this.TAILLE_CASE / 2;
                const x2 = (b.positionX - 1) * this.TAILLE_CASE + this.TAILLE_CASE / 2;
                const y2 = (b.positionY - 1) * this.TAILLE_CASE + this.TAILLE_CASE / 2;
                routes.push({ x1, y1, x2, y2, midX: (x1 + x2) / 2, midY: (y1 + y2) / 2, distance: '' });
            }
        }

        this.itineraireResultat.set({
            sauts: cheminIds.length - 1,
            distanceTotale: Math.round((distMap.get(idNoeud) ?? 0) * 10) / 10,
            routes
        });
        this.itineraireDepartId.set(null);
    }

    private CalculerCentresSecteurs(
        cellules: { cle: string; x: number; y: number; idSecteur: number }[],
        secteurs: Secteur[]
    ): SecteurCentreVisuel[]
    {
        const groupes = new Map<number, { sumX: number; sumY: number; count: number }>();
        for (const c of cellules)
        {
            const g = groupes.get(c.idSecteur) ?? { sumX: 0, sumY: 0, count: 0 };
            g.sumX += (c.x - 0.5) * this.TAILLE_CASE;
            g.sumY += (c.y - 0.5) * this.TAILLE_CASE;
            g.count++;
            groupes.set(c.idSecteur, g);
        }

        const centres: SecteurCentreVisuel[] = [];
        groupes.forEach((g, idSecteur) =>
        {
            const sec = secteurs.find(s => s.id == idSecteur);
            if (sec && g.count > 0)
            {
                centres.push({
                    nom: sec.nom,
                    x: g.sumX / g.count,
                    y: g.sumY / g.count,
                    couleur: sec.couleurHexa
                });
            }
        });
        return centres;
    }

    private ConstruireMacroExtras(): Map<number, MacroSystemeExtra>
    {
        const map = new Map<number, MacroSystemeExtra>();
        for (const v of this.listeVaisseauEnReparation())
        {
            if (v.idSystemeReparation)
            {
                const cur = map.get(v.idSystemeReparation) ?? { nbVaisseauxReparation: 0, nbRapports: 0 };
                cur.nbVaisseauxReparation++;
                map.set(v.idSystemeReparation, cur);
            }
        }
        return map;
    }

    private ConstruireMicroExtras(): Map<number, MicroPlaneteExtra>
    {
        const map = new Map<number, MicroPlaneteExtra>();
        const faction = this.filtreFaction();
        const statut = this.filtreStatut();

        for (const p of this.listePlanete())
        {
            const nbVaisseauxReparation = this.listeVaisseauEnReparation().filter(v => v.idPlaneteReparation === p.id).length;
            const nbRapports = this.resumeRapportsPlanete().get(p.id) ?? 0;
            const estFiltreValide =
                (faction === null || p.appartenance === faction) &&
                (statut === null || p.statut === statut);

            map.set(p.id, { nbVaisseauxReparation, nbRapports, estFiltreValide });
        }
        return map;
    }

    private DessinerMinimap(): void
    {
        const canvas = this.minimapCanvas()?.nativeElement;
        if (!canvas)
            return;

        const ctx = canvas.getContext('2d');
        if (!ctx)
            return;

        const w = canvas.width;
        const h = canvas.height;
        const worldSize = 10000;
        const ratio = w / worldSize;

        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(5, 10, 20, 0.9)';
        ctx.fillRect(0, 0, w, h);

        if (!this.systemeActif())
        {
            const secteurs = this.listeSecteur();
            for (const c of this.cellulesPeintes())
            {
                const col = secteurs.find(s => s.id == c.idSecteur)?.couleurHexa;
                if (col)
                {
                    ctx.fillStyle = col;
                    ctx.globalAlpha = 0.4;
                    ctx.fillRect((c.x - 1) * 100 * ratio, (c.y - 1) * 100 * ratio, Math.max(1.5, 100 * ratio), Math.max(1.5, 100 * ratio));
                }
            }
            ctx.globalAlpha = 1;

            ctx.fillStyle = '#38bdf8';
            for (const s of this.listeSysteme())
            {
                ctx.beginPath();
                ctx.arc((s.positionX - 0.5) * 100 * ratio, (s.positionY - 0.5) * 100 * ratio, 2.2, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        else
        {
            for (const p of this.listePlanete())
            {
                ctx.fillStyle = this.ObtenirCouleurAppartenance(p.appartenance);
                ctx.beginPath();
                ctx.arc((p.positionX - 0.5) * 100 * ratio, (p.positionY - 0.5) * 100 * ratio, 2.4, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        // Viewport rectangle
        const vRect = this.viewport().nativeElement.getBoundingClientRect();
        const scale = this.echelle();
        const vx = (-this.panX() / scale) * ratio;
        const vy = (-this.panY() / scale) * ratio;
        const vw = (vRect.width / scale) * ratio;
        const vh = (vRect.height / scale) * ratio;

        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(vx, vy, vw, vh);
    }

    InteragirAvecOrbite(event: Event, planete: any, indexOrbite: number) 
    {
        event.stopPropagation();

        const orbiteCible = planete.listeOrbite[indexOrbite];

        if (this.outilActif() === 'gomme') 
        {
            const LISTE = planete.listeOrbite.filter((x, index) => index != indexOrbite);
            this.planeteServ.ModifierOrbite(planete.id, LISTE).subscribe({
                next: () => 
                    {
                        const orbiteCible = planete.listeOrbite[indexOrbite];

                        if (orbiteCible?.estCeintureAsteroide)
                        {
                            const cle = `statique-large-${orbiteCible.orbiteX}-${orbiteCible.orbiteY}-${orbiteCible.densite}`;
                            this.cacheRoches.delete(cle);
                        }

                        this.listePlanete.update(liste => 
                        {
                            const c = liste.find(p => p.id == planete.id);
                            c.listeOrbite = LISTE;

                            return [...liste];
                        });

                        this.snackBarServ.Ok("Tracé orbital ciblé détruit");
                    }
            });
        }
        else if (this.outilActif() === 'densite' && orbiteCible.estCeintureAsteroide) 
        {
            const ancienneCle = `statique-large-${orbiteCible.orbiteX}-${orbiteCible.orbiteY}-${orbiteCible.densite}`;
            this.cacheRoches.delete(ancienneCle);

            orbiteCible.densite = this.densitePinceau();
            this.listePlanete.update(liste => [...liste]);

            this.planeteServ.ModifierOrbite(planete.id, planete.listeOrbite).subscribe({ 
                next: () => this.snackBarServ.Ok(`Ceinture calibrée au niveau ${this.densitePinceau()}`)
            });
        }
    }

    @HostListener('window:mouseup')
    @HostListener('window:touchend')
    protected onMouseUp(): void 
    {
        this.scrollDirectionX = 0;
        this.scrollDirectionY = 0;

        this.isDragging.set(false);
        this.estEnTrainDePeindre.set(false);
        this.pinchStartDist = null;
        this.pixiEngine?.clearPointerDownNoeud();

        const planeteCible = this.planeteEditionOrbite();
        const indexEdition = this.indexOrbiteEdition();
        
        if (planeteCible && indexEdition !== null)
        {
            const orbiteEnCours = planeteCible.listeOrbite[indexEdition];

            if (this.outilActif() !== 'orbite-decalage' && orbiteEnCours.orbiteX <= 10) 
            {
                planeteCible.listeOrbite.splice(indexEdition, 1);
                this.planeteEditionOrbite.set(null);
                this.indexOrbiteEdition.set(null);

                return; 
            }

            this.planeteServ.ModifierOrbite(planeteCible.id, planeteCible.listeOrbite).subscribe({
                next: () => this.snackBarServ.Ok("Orbites synchronisées avec succès"),
                error: () => this.snackBarServ.Erreur("Échec de la transmission orbitale")
            });
        }
        
        // On relâche la prise dans tous les cas
        this.planeteEditionOrbite.set(null);
        this.indexOrbiteEdition.set(null);
    }

    @HostListener('window:mousemove', ['$event'])
    @HostListener('window:touchmove', ['$event'])
    protected onMouseMove(event: MouseEvent | TouchEvent): void 
    {
        if (typeof TouchEvent !== 'undefined' && event instanceof TouchEvent && event.touches.length === 2 && this.pinchStartDist)
        {
            const t1 = event.touches[0];
            const t2 = event.touches[1];
            const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
            const oldScale = this.echelle();
            const newScale = Math.min(Math.max(0.15, this.pinchStartScale * (dist / this.pinchStartDist)), 3);

            if (oldScale !== newScale)
            {
                const rect = this.viewport().nativeElement.getBoundingClientRect();
                const midX = ((t1.clientX + t2.clientX) / 2) - rect.left;
                const midY = ((t1.clientY + t2.clientY) / 2) - rect.top;

                const newPanX = midX - ((midX - this.panX()) / oldScale) * newScale;
                const newPanY = midY - ((midY - this.panY()) / oldScale) * newScale;

                this.echelle.set(newScale);
                this.panX.set(newPanX);
                this.panY.set(newPanY);
                this.pixiEngine?.setCamera(newPanX, newPanY, newScale, false);
            }

            return;
        }

        const clientX = event instanceof MouseEvent ? event.clientX : event.touches[0].clientX;
        const clientY = event instanceof MouseEvent ? event.clientY : event.touches[0].clientY;

        // Mise à jour de la mémoire radar
        this.derniereSourisX = clientX;
        this.derniereSourisY = clientY;

        if (this.planeteEditionOrbite() && this.indexOrbiteEdition() !== null) 
        {
            // 1. On dessine l'orbite avec la position actuelle
            this.MettreAJourOrbiteEnCours();

            // 2. Analyse de proximité des bords de l'écran
            const viewportRect = this.viewport().nativeElement.getBoundingClientRect();
            
            this.scrollDirectionX = 0;
            this.scrollDirectionY = 0;

            if (clientX < viewportRect.left + this.margeScrollEdge) this.scrollDirectionX = 1; // Bord Gauche
            else if (clientX > viewportRect.right - this.margeScrollEdge) this.scrollDirectionX = -1; // Bord Droit

            if (clientY < viewportRect.top + this.margeScrollEdge) this.scrollDirectionY = 1; // Bord Haut
            else if (clientY > viewportRect.bottom - this.margeScrollEdge) this.scrollDirectionY = -1; // Bord Bas

            // 3. Allumage des moteurs si on est sur un bord et qu'ils sont éteints
            if ((this.scrollDirectionX !== 0 || this.scrollDirectionY !== 0) && !this.boucleEdgeScroll) {
                this.LancerEdgeScrolling();
            }

            return; 
        }

        if (this.estEnTrainDePeindre()) 
        {
            this.AppliquerPeinture(event);
            return;
        }

        if (!this.isDragging()) return;

        const newPanX = clientX - this.startDragX;
        const newPanY = clientY - this.startDragY;
        this.panX.set(newPanX);
        this.panY.set(newPanY);
        this.pixiEngine?.setCamera(newPanX, newPanY, this.echelle(), false);
    }

   protected RecentrerCarte(): void
    {
        const ecranRect = this.viewport().nativeElement.getBoundingClientRect();
        const screenW = ecranRect.width;
        const screenH = ecranRect.height;

        // 1. Déterminer quelles cibles on doit encadrer selon la vue (Macro ou Micro)
        let noeudsVisibles: any[] = [];
        
        if (!this.systemeActif()) {
            // VUE MACRO : On englobe tous les systèmes
            noeudsVisibles = this.listeSysteme();
        } else {
            // VUE MICRO : On englobe les planètes, le soleil, les lunes et les astéroïdes
            noeudsVisibles = this.listePlanete();
        }

        // S'il n'y a rien sur le radar, on se place au centre exact de la grille (Case 50,50)
        if (noeudsVisibles.length === 0) 
        {
            const vueGlobaleEchelle = 0.15;
            const pX = (screenW / 2) - (5000 * vueGlobaleEchelle);
            const pY = (screenH / 2) - (5000 * vueGlobaleEchelle);
            this.echelle.set(vueGlobaleEchelle);
            this.panX.set(pX);
            this.panY.set(pY);
            this.pixiEngine?.setCamera(pX, pY, vueGlobaleEchelle, true);
            return;
        }

        // 2. Recherche des coordonnées extrêmes (Nord, Sud, Est, Ouest)
        let minX = Infinity, maxX = -Infinity;
        let minY = Infinity, maxY = -Infinity;

        noeudsVisibles.forEach(n => {
            if (n.positionX < minX) minX = n.positionX;
            if (n.positionX > maxX) maxX = n.positionX;
            if (n.positionY < minY) minY = n.positionY;
            if (n.positionY > maxY) maxY = n.positionY;
        });

        // 3. Conversion des cases en pixels (avec 2 cases de marge pour respirer)
        minX = (minX - 2) * this.TAILLE_CASE;
        maxX = (maxX + 1) * this.TAILLE_CASE;
        minY = (minY - 2) * this.TAILLE_CASE;
        maxY = (maxY + 1) * this.TAILLE_CASE;

        const largeurZone = maxX - minX;
        const hauteurZone = maxY - minY;
        const centreZoneX = minX + (largeurZone / 2);
        const centreZoneY = minY + (hauteurZone / 2);

        // 4. Calcul du niveau de zoom parfait pour tout faire rentrer
        const scaleX = screenW / largeurZone;
        const scaleY = screenH / hauteurZone;
        let echelleIdeale = Math.min(scaleX, scaleY);
        
        // Sécurité : On bloque l'échelle entre 0.15 (très reculé) et 1.5 (pour ne pas trop zoomer s'il n'y a qu'une planète)
        echelleIdeale = Math.min(Math.max(0.15, echelleIdeale), 1.5);

        // 5. Exécution de la translation géométrique
        const targetPanX = (screenW / 2) - (centreZoneX * echelleIdeale);
        const targetPanY = (screenH / 2) - (centreZoneY * echelleIdeale);
        this.echelle.set(echelleIdeale);
        this.panX.set(targetPanX);
        this.panY.set(targetPanY);
        this.pixiEngine?.setCamera(targetPanX, targetPanY, echelleIdeale, true);
    }

    protected AppliquerPeinture(event: MouseEvent | TouchEvent): void 
    {
        const clientX = event instanceof MouseEvent ? event.clientX : event.touches[0].clientX;
        const clientY = event instanceof MouseEvent ? event.clientY : event.touches[0].clientY;

        if (!this.pixiEngine)
            return;

        const { caseX, caseY } = this.pixiEngine.screenToGrid(clientX, clientY);

        if (caseX < 1 || caseX > 100 || caseY < 1 || caseY > 100) 
            return;

        const cle = `${caseX}-${caseY}`;
        const mapActuelle = new Map(this.brouillonSecteurs());
        const secteurExistant = mapActuelle.get(cle);

        if (this.outilActif() == 'pinceau' && this.secteurActifId()) 
        {
            // Vérification du VERROU FRONTIÈRE
            if (secteurExistant && this.verrouFrontiere() && secteurExistant !== this.secteurActifId()) 
                return; 

            mapActuelle.set(cle, this.secteurActifId());
        } 
        else if (this.outilActif() == 'gomme') 
            mapActuelle.delete(cle);

        this.brouillonSecteurs.set(mapActuelle);
    }

    protected SauvegarderSecteurs(): void 
    {
        const payload: SecteurSynchroniser = {
            listeCaseAjouter: [],
            listeCaseModifier: [],
            listeCaseSupprimer: []
        };

        this.brouillonSecteurs().forEach((idSecteur, cle) => 
        {
            const [x, y] = cle.split('-').map(Number);
            const ancienSecteur = this.archiveSecteurs.get(cle);

            if (ancienSecteur === undefined)
                payload.listeCaseAjouter.push({ positionX: x, positionY: y, idSecteur: idSecteur });

            else if (ancienSecteur != idSecteur)
                payload.listeCaseModifier.push({ positionX: x, positionY: y, idSecteurNouveau: idSecteur });
        });

        this.archiveSecteurs.forEach((ancienSecteur, cle) => 
        {
            if (!this.brouillonSecteurs().has(cle)) 
            {
                const [x, y] = cle.split('-').map(Number);
                payload.listeCaseSupprimer.push({ positionX: x, positionY: y });
            }
        });

        this.secteurServ.Synchroniser(payload).subscribe({
            next: () => {
                this.AppliquerSynchronisationLocale();
            },
            error: () => this.snackBarServ.Erreur("Échec de la transmission au serveur.")
        });
    }

    protected onContextMenu(event: MouseEvent): void 
    {
        event.preventDefault(); 

        // Ne pas ouvrir le menu si on navigue au click droit avec un pinceau ou gomme
        if (this.modeEdition() && !this.systemeActif() && this.outilActif() != 'main')
            return;

        if (!this.droit?.peutEcrire && !this.droit?.peutSupprimer && !this.droitGroupe()?.peutEditerCarte) 
            return;

        if (!this.pixiEngine)
            return;

        const { caseX, caseY } = this.pixiEngine.screenToGrid(event.clientX, event.clientY);

        if (caseX < 1 || caseX > 100 || caseY < 1 || caseY > 100) return;

        // 1. On réinitialise les cibles précédentes
        this.planeteCibleMenu.set(null);
        this.systemeCibleMenu.set(null);

        // On cherche si un astre occupe la case visée
        if (!this.systemeActif()) 
        {
            const sys = this.listeSysteme().find(s => s.positionX == caseX && s.positionY == caseY);
            if (sys) this.systemeCibleMenu.set(sys);
        } 
        else 
        {
            const planete = this.listePlanete().find(p => p.positionX == caseX && p.positionY == caseY);

            if (planete) 
                this.planeteCibleMenu.set(planete);
        }

        // 3. Mise à jour des coordonnées
        this.clicX.set(caseX);
        this.clicY.set(caseY);
        this.contextMenuPosition.x = event.clientX + 'px';
        this.contextMenuPosition.y = event.clientY + 'px';

        this.contextMenuTrigger().openMenu();
    }

    protected OuvrirModalAjouterModifierSysteme(): void 
    {
        const DIALOG_REF = this.dialog.open(AjouterModifierSysteme, { 
            width: this.estMobile ? "95%" : "60%", 
            maxWidth: "100vw",
            data: this.systemeCibleMenu() ?? {
                positionX: this.clicX(), 
                positionY: this.clicY() 
            }
        });

        DIALOG_REF.afterClosed().subscribe({
            next: (retour: Systeme | null) =>
            {
                const estUneModification = this.systemeCibleMenu() !== null;
                this.systemeCibleMenu.set(null);

                if(retour)
                {
                    if(estUneModification)
                    {
                        this.listeSysteme.update(liste => 
                            liste.map(x => x.id === retour.id ? retour : x)
                        );
                    }
                    else
                        this.listeSysteme.update(x => [...x, retour]);
                }
            }
        });
    }

    protected OuvrirModalAjouterModifierPlanete(): void 
    {
        const DIALOG_REF = this.dialog.open(AjouterModifierPlaneteOrigine, {
            width: this.estMobile ? "95%" : "60%", 
            maxWidth: "100vw",
            data: this.planeteCibleMenu() ?? {
                idSysteme: this.systemeActif().id,
                positionX: this.clicX(),
                positionY: this.clicY()
            }
        });

        DIALOG_REF.afterClosed().subscribe({
            next: (retour: PlaneteOrigine | null) =>
            {
                const estUneModification = this.planeteCibleMenu() !== null;
                this.planeteCibleMenu.set(null);

                if(retour)
                {
                    if(estUneModification)
                    {
                        this.listePlanete.update(liste => 
                            liste.map(x => 
                            {
                                if (x.id === retour.id)
                                {
                                    retour.listeOrbite = x.listeOrbite;
                                    return retour;
                                }
                                return x;
                            })
                        );
                    }
                    else
                        this.listePlanete.update(x => [...x, retour]);
                }
            }
        });
    }

    protected OuvrirModalAjouterModifierSecteur(secteur?: Secteur): void 
    {
        const DIALOG_REF = this.dialog.open(AjouterModifierSecteur, { 
            width: this.estMobile ? "95%" : "400px", 
            maxWidth: "100vw",
            data: secteur 
        });

        DIALOG_REF.afterClosed().subscribe(retour => {
            if (retour) this.ListerSecteur();
        });
    }

    protected OuvrirModalConfirmationSuppression(): void
    {
        let messageCible = "";
        
        if (this.planeteCibleMenu()) 
            messageCible = "de la planète " + this.planeteCibleMenu().nom ? this.planeteCibleMenu().nom : "";

        else if (this.systemeCibleMenu())
            messageCible = "du système " + this.systemeCibleMenu().nom + " et de tous ses astres";

        const MESSAGE = `Confirmez-vous la suppression ${messageCible} ?`;

        this.dialogConfirmationServ.Ouvrir("Suppression galactique", MESSAGE).subscribe({
            next: (retour) =>
            {
                if(retour)
                {
                    if (this.planeteCibleMenu()) 
                        this.SupprimerPlanete();

                    else if (this.systemeCibleMenu()) 
                        this.SupprimerSysteme();
                }
            }
        });
    }

    protected ObtenirCouleurSecteur(idSecteur: number): string 
    {
        return this.listeSecteur().find(s => s.id == idSecteur)?.couleurHexa || 'transparent';
    }

    protected ObtenirSecteur(idSecteur: number | null): Secteur | undefined 
    {
        if (!idSecteur) 
            return undefined;
        
        return this.listeSecteur().find(s => s.id == idSecteur);
    }

    protected ObtenirCouleurAppartenance(appartenance: EAppartenancePlanete): string 
    {
        switch (appartenance)
        {
            case EAppartenancePlanete.Humain:
            case EAppartenancePlanete.UNSC: return "#00a8ff";
            case EAppartenancePlanete.Convenant: return "#9c88ff";
            case EAppartenancePlanete.Insurrection: return "#fbc531";
            case EAppartenancePlanete.Brute: return "#e84118";
            case EAppartenancePlanete.Parasite: return "#A0522D";
            case EAppartenancePlanete.Foreneur: return "#00cec9";
            case EAppartenancePlanete.ClassifierONI: return "#2d3436";
            case EAppartenancePlanete.Neutre:
            default: return "#7f8fa6";
        }
    }

    protected GenererRochesCluster(planeteId: number, densite: number = 2): any[] 
    {
        const cle = `cluster-eclate-${planeteId}-${densite}`;
        if (this.cacheRoches.has(cle)) return this.cacheRoches.get(cle)!;

        let nombreDeRoches = 4;
        let rayonDispersion = 35; 

        if (densite === 2)
        {
            nombreDeRoches = 10; 
            rayonDispersion = 55;
        } 
        else if (densite === 3) 
        {
            nombreDeRoches = 25;
            rayonDispersion = 80;
        }
        else if (densite === 4)
        {
            nombreDeRoches = 48;
            rayonDispersion = 105;
        }
        else if (densite >= 5)
        {
            nombreDeRoches = 80;
            rayonDispersion = 130;
        }
        
        const roches = [];
        
        for (let i = 0; i < nombreDeRoches; i++) {
            // Répartition en cercle (comme les ceintures) pour forcer l'étalement dans toutes les directions
            const angle = (i / nombreDeRoches) * Math.PI * 2;
            
            // Distance du centre : on force l'éloignement (minimum 20% du rayon max, max 100%)
            const eloignement = 0.2 + (Math.abs(Math.sin(i * 33.7)) * 0.8);
            const rayon = rayonDispersion * eloignement;
            
            // Coordonnées relatives au point zéro (le centre absolu)
            const x = Math.cos(angle) * rayon;
            const y = Math.sin(angle) * rayon;
            
            // Échelles chaotiques (de 0.3 pour les poussières à 1.3 pour les astéroïdes massifs)
            const echelle = 0.3 + (Math.abs(Math.cos(i * 19.4)) * 1.0);
            const rotation = (i * 113) % 360;

            roches.push({ x, y, rotation, scale: echelle });
        }
        
        this.cacheRoches.set(cle, roches);
        return roches;
    }

    protected ObtenirLibelleStatut(statut: EStatusPlanete): string 
    {
        switch (statut) 
        {
            case EStatusPlanete.Vitrifier: return "Vitrifiée";
            case EStatusPlanete.VitrifierPartielle: return "Vitrification Partielle";
            case EStatusPlanete.EnGuerre: return "En Guerre";
            case EStatusPlanete.EnPaix: return "En Paix";
            case EStatusPlanete.RocheSpatial: return "Roche Spatiale";
            case EStatusPlanete.Inhabiter: return "Inhabité";
            case EStatusPlanete.ControlPartiel: return "Contrôle Partiel";
            case EStatusPlanete.ControlTotal: return "Contrôle Total";
            case EStatusPlanete.ClassifierONI: return "Classifié O.N.I.";
            default: return "Inconnu";
        }
    }

    protected ObtenirLibelleType(type: ETypePlanete): string 
    {
        switch (type) 
        {
            case ETypePlanete.Planete: return "Planète";
            case ETypePlanete.Lune: return "Lune / Satellite";
            case ETypePlanete.Asteroide: return "Champ d'astéroïdes";
            case ETypePlanete.Soleil: return "Étoile Standard (Jaune)";
            case ETypePlanete.NaineBlanche: return "Naine Blanche";
            case ETypePlanete.NaineRouge: return "Naine Rouge";
            case ETypePlanete.GeanteRouge: return "Géante Rouge";
            case ETypePlanete.SupergeanteBleue: return "Supergéante Bleue";
            case ETypePlanete.GeanteGazeuse: return "Géante Gazeuse";
            case ETypePlanete.GeanteGazeuseAnneaux: return "Géante Gazeuse (Anneaux)";
            case ETypePlanete.NaineGazeuse: return "Naine Gazeuse";
            case ETypePlanete.TrouNoir: return "Trou Noir";
            case ETypePlanete.Halo: return "Installation Halo";
            case ETypePlanete.StationCivil: return "Station Civile";
            case ETypePlanete.StationMilitaire: return "Station Militaire";
            default: return "Astre Inconnu";
        }
    }

    protected ObtenirLibelleAppartenance(appartenance: EAppartenancePlanete): string 
    {
        switch (appartenance) 
        {
            case EAppartenancePlanete.Humain: return "Humanité";
            case EAppartenancePlanete.Insurrection: return "Insurrection";
            case EAppartenancePlanete.Convenant: return "Alliance Covenante";
            case EAppartenancePlanete.Parasite: return "Le Parasite";
            case EAppartenancePlanete.Brute: return "Brutes";
            case EAppartenancePlanete.Neutre: return "Non-Aligné";
            case EAppartenancePlanete.ClassifierONI: return "Classifié O.N.I.";
            case EAppartenancePlanete.UNSC: return "U.N.S.C.";
            case EAppartenancePlanete.Foreneur: return "Forerunner";
            default: return "Inconnue";
        }
    }

    protected CalculerOmbresStellaires(): void 
    {
        const planètes = this.listePlanete();
        // On cherche l'étoile centrale du système (Soleil ou géante)
        const etoile = planètes.find(p => 
            p.type === ETypePlanete.Soleil || 
            p.type === ETypePlanete.NaineBlanche || 
            p.type === ETypePlanete.NaineRouge || 
            p.type === ETypePlanete.GeanteRouge || 
            p.type === ETypePlanete.SupergeanteBleue
        );

        if (!etoile) return;

        planètes.forEach(p => {
            if (p.id === etoile.id) return;

            // Calcul de l'angle entre l'étoile et la planète
            const dx = p.positionX - etoile.positionX;
            const dy = p.positionY - etoile.positionY;
            
            const distance = Math.sqrt(dx * dx + dy * dy) || 1;
            
            // Normalisation et inversion pour orienter l'ombre à l'opposé de l'étoile
            const shadowX = Math.round((-dx / distance) * 12);
            const shadowY = Math.round((-dy / distance) * 12);

            // Injection des variables CSS personnalisées sur l'élément
            p.shadowStyle = `inset ${shadowX}px ${shadowY}px 15px rgba(0,0,0,0.8)`;
        });
    }

    private MettreAJourOrbiteEnCours(): void 
    {
        const planete = this.planeteEditionOrbite();
        const index = this.indexOrbiteEdition();
        
        if (!planete || index === null) return;

        const rect = this.pixiContainer().nativeElement.getBoundingClientRect();

        // On utilise la dernière position connue de la souris
        const xReel = (this.derniereSourisX - rect.left - this.panX()) / this.echelle();
        const yReel = (this.derniereSourisY - rect.top - this.panY()) / this.echelle();
        const pX = (planete.positionX - 1) * this.TAILLE_CASE + (this.TAILLE_CASE / 2);
        const pY = (planete.positionY - 1) * this.TAILLE_CASE + (this.TAILLE_CASE / 2);

        const dx = xReel - pX;
        const dy = yReel - pY;
        
        const distance = Math.sqrt(dx * dx + dy * dy);
        const diametre = Math.round(distance * 2);
        const angle = Math.round(Math.atan2(dy, dx) * (180 / Math.PI));

        this.listePlanete.update(liste => 
        {
            const cible = liste.find(p => p.id === planete.id);
            if (cible && cible.listeOrbite[index]) 
            {
                if (this.outilActif() === 'orbite-decalage') 
                {
                    cible.listeOrbite[index].orbiteDecalageX = Math.round(dx);
                    cible.listeOrbite[index].orbiteDecalageY = Math.round(dy);
                } 
                else 
                {
                    const EST_ROND = this.outilActif() == "orbite-ronde" || this.outilActif() == "ceinture-ronde";
                    cible.listeOrbite[index].orbiteX = diametre;
                    cible.listeOrbite[index].orbiteY = EST_ROND ? diametre : Math.round(diametre * 0.5);
                    cible.listeOrbite[index].orbiteAngle = angle;
                }
            }
            return [...liste];
        });
    }

    private LancerEdgeScrolling(): void 
    {
        const update = () => {
            // Si on lâche l'orbite ou si on quitte la bordure, on coupe les moteurs
            if (!this.planeteEditionOrbite() || (this.scrollDirectionX === 0 && this.scrollDirectionY === 0)) {
                this.boucleEdgeScroll = null;
                return;
            }

            // 1. Déplacement de la caméra
            const pX = this.panX() + (this.scrollDirectionX * this.vitesseEdgeScroll);
            const pY = this.panY() + (this.scrollDirectionY * this.vitesseEdgeScroll);
            this.panX.set(pX);
            this.panY.set(pY);
            this.pixiEngine?.setCamera(pX, pY, this.echelle(), false);

            // 2. Recalcul visuel de l'orbite (indispensable car la planète s'éloigne de la souris !)
            this.MettreAJourOrbiteEnCours();

            this.boucleEdgeScroll = requestAnimationFrame(update);
        };
        
        this.boucleEdgeScroll = requestAnimationFrame(update);
    }

    private LancerMoteursCamera(): void 
    {
        // Fonction récursive qui s'exécute à la vitesse de rafraîchissement de votre écran (ex: 60Hz)
        const update = () => {
            let dx = 0;
            let dy = 0;

            if (this.propulseursActifs.ArrowUp) 
                dy += this.vitesseNavigation;

            if (this.propulseursActifs.ArrowDown) 
                dy -= this.vitesseNavigation;

            if (this.propulseursActifs.ArrowLeft) 
                dx += this.vitesseNavigation;

            if (this.propulseursActifs.ArrowRight) 
                dx -= this.vitesseNavigation;

            if (dx !== 0 || dy !== 0) 
            {
                const pX = this.panX() + dx;
                const pY = this.panY() + dy;
                this.panX.set(pX);
                this.panY.set(pY);
                this.pixiEngine?.setCamera(pX, pY, this.echelle(), false);
            }

            this.boucleAnimation = requestAnimationFrame(update);
        };
        
        this.boucleAnimation = requestAnimationFrame(update);
    }

    private AppliquerSynchronisationLocale(): void 
    {
        // 1. On met à jour l'Archive de sécurité pour qu'elle corresponde au Brouillon
        this.archiveSecteurs.clear();
        this.brouillonSecteurs().forEach((idSecteur, cle) => {
            this.archiveSecteurs.set(cle, idSecteur);
        });

        // 2. On reconstruit les listes de positions dans listeSecteur localement
        this.listeSecteur.update(secteursCourants => {
            
            // On vide les positions actuelles de chaque secteur
            const secteursMisAJour = secteursCourants.map(secteur => ({
                ...secteur,
                listePosition: []
            }));

            // On repeuple avec le brouillon parfait
            this.brouillonSecteurs().forEach((idSecteur, cle) => {
                const [x, y] = cle.split('-').map(Number);
                
                const secteurCible = secteursMisAJour.find(s => s.id === idSecteur);
                if (secteurCible) {
                    secteurCible.listePosition.push({ positionX: x, positionY: y });
                }
            });

            return secteursMisAJour;
        });

        this.snackBarServ.Ok("Topographie synchronisée");
    }

    private GenererLignesSpatiales(astres: any[], connexions: any[], cleIdA: string, cleIdB: string) 
    {
        return connexions.map(conn => {
            const astA = astres.find(a => a.id === conn[cleIdA]);
            const astB = astres.find(a => a.id === conn[cleIdB]);

            if (!astA || !astB) return null;

            const x1 = (astA.positionX - 1) * this.TAILLE_CASE + (this.TAILLE_CASE / 2);
            const y1 = (astA.positionY - 1) * this.TAILLE_CASE + (this.TAILLE_CASE / 2);
            const x2 = (astB.positionX - 1) * this.TAILLE_CASE + (this.TAILLE_CASE / 2);
            const y2 = (astB.positionY - 1) * this.TAILLE_CASE + (this.TAILLE_CASE / 2);

            return { x1, y1, x2, y2, midX: (x1 + x2) / 2, midY: (y1 + y2) / 2, distance: conn.distance };
        }).filter(route => route !== null);
    }

    private SupprimerSysteme(): void
    {
        const ID = this.systemeCibleMenu().id;

        this.systemeServ.Supprimer(ID).subscribe({
            next: () =>
            {
                this.snackBarServ.Ok("Le système a été supprimé");
                this.listeSysteme.update(x => x.filter(y => y.id != ID));
                this.listeSystemeConnexion.update(x => x.filter(y => !(y.idSystemeA == ID || y.idSystemeB == ID)))

                const idsPlanetesDetruites = this.listePlanete()
                    .filter(p => p.idSysteme === ID)
                    .map(p => p.id);

                this.listePlaneteConnexion.update(routes => 
                    routes.filter(r => 
                        !idsPlanetesDetruites.includes(r.idPlaneteA) && 
                        !idsPlanetesDetruites.includes(r.idPlaneteB)
                    )
                );

                this.systemeCibleMenu.set(null);
                this.RetourVueGalactique();
            }
        });
    }

    private SupprimerPlanete(): void
    {
        const ID = this.planeteCibleMenu().id;
        this.planeteServ.Supprimer(ID).subscribe({
            next: () =>
            {
                this.snackBarServ.Ok("La planete a été supprimée");
                this.listePlanete.update(x => x.filter(y => y.id != ID))
                this.listePlaneteConnexion.update(x => x.filter(y => !(y.idPlaneteA == ID || y.idPlaneteB == ID)))
                this.planeteCibleMenu.set(null);
            }
        });
    }

    private ListerPlaneteConnexion(): void 
    {
        this.planeteServ.ListerConnexion().subscribe({ next: (retour) => this.listePlaneteConnexion.set(retour) });
    }

    private ListerPlaneteSysteme(_idSysteme: number): void 
    {
        this.planeteServ.Lister(_idSysteme).subscribe({ 
            next: (retour) => 
            {
                this.listePlanete.set(retour);
                this.CalculerOmbresStellaires();
                this.RecentrerCarte();
            }
        });
    }

    private ListerSysteme(): void 
    {
        this.systemeServ.Lister().subscribe({ 
            next: (retour) => 
            {
                this.listeSysteme.set(retour);
                
                if (!this.systemeActif())
                    this.RecentrerCarte();
            }
        });

        this.systemeServ.ListerConnexion().subscribe({ next: (retour) => this.listeSystemeConnexion.set(retour) });
    }

    private ListerSecteur(): void
    {
        this.secteurServ.Lister().subscribe({ 
            next: (retour) => 
            {
                this.listeSecteur.set(retour);
                this.archiveSecteurs.clear();
                const initialMap = new Map<string, number>();
                
                retour.forEach(secteur => 
                {
                    if (secteur.listePosition) 
                    {
                        secteur.listePosition.forEach(pos => 
                        {
                            const cle = `${pos.positionX}-${pos.positionY}`;
                            this.archiveSecteurs.set(cle, secteur.id);
                            initialMap.set(cle, secteur.id);
                        });
                    }
                });

                this.brouillonSecteurs.set(initialMap);
                
                if (retour.length > 0) 
                    this.secteurActifId.set(retour[0].id);
            },
            error: (err) => console.error("Erreur Radar Secteurs :", err)
        });
    }
}