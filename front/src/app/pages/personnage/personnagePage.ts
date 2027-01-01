import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { PersonnageService } from '@services/PersonnageService';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from "@angular/material/button";
import { MatIcon } from "@angular/material/icon";
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatDialog } from '@angular/material/dialog';
import { AjouterModifierPersonnage } from '@modals/ajouter-modifier-personnage/ajouter-modifier-personnage';
import { Personnage } from '@models/Personnage';
import { PersonnageMort } from '@models/PersonnageMort';
import { EStatutDisparition } from '@enums/EStatutDisparition';
import { SnackBarService } from '@services/SnackBarService';
import { DialogConfirmationService } from '@services/DialogConfirmationService';
import { InputFile } from "@jetonpeche/angular-mat-input";
import { FichierService } from '@services/FichierService';
import { ETypeRessource } from '@enums/ETypeRessource';
import { Droit } from '@models/DroitGroupe';
import { AuthentificationService } from '@services/AuthentificationService';
import { EUrl } from '@enums/EUrl';
import { ModalPersonnageParticiperOperation } from './modal-personnage-participer-operation/modal-personnage-participer-operation';
import { MatCheckboxChange, MatCheckboxModule } from "@angular/material/checkbox";
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDividerModule } from '@angular/material/divider';
import { MatTabsModule } from '@angular/material/tabs';
import { ModalInformation } from './modal-information/modal-information';
import { SlicePipe } from '@angular/common';
import { CompteAdmin } from '@models/CompteAdmin';
import { Boutique } from '@models/Boutique';
import { BoutiqueService } from '@services/BoutiqueService';
import { AjouterModifierMort } from '../cimetiere/ajouter-modifier-mort/ajouter-modifier-mort';
import { ModalSupprimerCompte, ModalSupprimerCompteData } from '@modals/modal-supprimer-compte/modal-supprimer-compte';

@Component({
  selector: 'app-personnage',
  imports: [SlicePipe, MatCheckboxModule, MatTooltipModule, MatCardModule, MatDividerModule, MatTabsModule, MatFormFieldModule, MatInputModule, MatButtonModule, MatIcon, InputFile],
  templateUrl: './personnagePage.html',
  styleUrl: './personnagePage.scss',
})
export class PersonnagePage implements OnInit
{
    protected droit: Droit;
    protected droitFichier: Droit;
    protected droitBoutique: Droit;
    protected readonly EStatutDisparition = EStatutDisparition;

    protected recherche = signal<string>('');
    protected pasValiderCheck = signal<boolean>(false);
    protected filtreMesPersonnages = signal<boolean>(false);
    protected filtrePnj = signal<boolean>(false);

    protected vueComptes = signal<boolean>(false);
    protected filtreMultiPerso = signal<boolean>(false);
    protected listeComptes = signal<CompteAdmin[]>([]);
    protected comptesOuverts = signal<Set<number>>(new Set());

    private listePersonnageCopie = signal<Personnage[]>([]);
    private listePersonnageMort = signal<PersonnageMort[]>([]);

    protected nbPasValider = computed(() => this.listePersonnageCopie().filter(x => !x.estValider).length);
    protected nbPnj = computed(() => this.listePersonnageCopie().filter(x => x.estValider && x.estPnj).length);
    protected nbMesPersonnages = computed(() =>
        this.listePersonnageCopie().filter(x => this.EstMonPersonnage(x)).length
        + this.listePersonnageMort().filter(x => x.idCompte === this.idPersonnageConnecte).length
    );

    protected listePersonnage = computed(() =>
    {
        const val = this.recherche().trim().toLowerCase();
        return this.listePersonnageCopie().filter(x =>
        {
            if (x.estValider !== !this.pasValiderCheck())
                return false;

            if (this.filtreMesPersonnages() && !this.EstMonPersonnage(x))
                return false;

            if (this.filtrePnj() && !x.estPnj)
                return false;

            if (val.length > 0)
            {
                const matchNom = x.nom.toLowerCase().includes(val);
                const matchDiscord = x.nomDiscord.toLowerCase().includes(val);
                const matchMatricule = x.matricule.toLowerCase().includes(val);
                if (!matchNom && !matchDiscord && !matchMatricule)
                    return false;
            }

            return true;
        });
    });

    protected mesPersonnagesMorts = computed(() =>
    {
        if (!this.filtreMesPersonnages() || this.filtrePnj())
            return [];

        const val = this.recherche().trim().toLowerCase();
        return this.listePersonnageMort().filter(m =>
        {
            if (m.idCompte !== this.idPersonnageConnecte)
                return false;

            if (val.length > 0 && !m.nom.toLowerCase().includes(val))
                return false;

            return true;
        });
    });

    protected comptesFiltres = computed(() =>
    {
        const val = this.recherche().trim().toLowerCase();
        return this.listeComptes().filter(c =>
        {
            if (this.filtreMultiPerso() && (c.personnagesVivants.length + c.personnagesMorts.length) <= 1)
                return false;

            if (val.length === 0)
                return true;

            if (c.nomDiscord.toLowerCase().includes(val)
                || c.nomPrincipal.toLowerCase().includes(val)
                || (c.login && c.login.toLowerCase().includes(val)))
                return true;

            if (c.personnagesVivants.some(p =>
                p.nom.toLowerCase().includes(val)
                || p.matricule.toLowerCase().includes(val)
                || p.nomDiscord.toLowerCase().includes(val)))
                return true;

            if (c.personnagesMorts.some(m => m.nom.toLowerCase().includes(val)))
                return true;

            return false;
        });
    });

    private personnageServ = inject(PersonnageService);
    private boutiqueServ = inject(BoutiqueService);
    private dialog = inject(MatDialog);
    private snackBarServ = inject(SnackBarService);
    private fichierServ = inject(FichierService);
    private dialogServ = inject(DialogConfirmationService);
    private authServ = inject(AuthentificationService);
    protected droitGroupe = this.authServ.droitGroupe;
    protected peutVoirVueComptes = computed(() => (this.droitGroupe()?.peutVoirComptes || this.droitGroupe()?.peutSupprimerCompte) ?? false);
    protected peutSupprimerCompte = computed(() => this.droitGroupe()?.peutSupprimerCompte ?? false);
    protected idPersonnageConnecte = this.authServ.RecupererIdPersonnage();
    private readonly estMobile = window.innerWidth <= 800;

    ngOnInit(): void
    {
        this.Lister();

        this.droit = this.authServ.RecupererDroit(EUrl.Personnage);
        this.droitFichier = this.authServ.RecupererDroit(EUrl.UploadFichier);
        this.droitBoutique = this.authServ.RecupererDroit(EUrl.Boutique);
    }

    protected BasculerVueComptes(): void
    {
        const prochainEtat = !this.vueComptes();
        this.vueComptes.set(prochainEtat);

        if (prochainEtat)
            this.ListerComptes();
    }

    protected ToggleCompte(_idCompte: number): void
    {
        this.comptesOuverts.update(set =>
        {
            const copie = new Set(set);
            if (copie.has(_idCompte))
                copie.delete(_idCompte);
            else
                copie.add(_idCompte);
            return copie;
        });
    }

    protected EstOuvert(_idCompte: number): boolean
    {
        return this.comptesOuverts().has(_idCompte);
    }

    protected FiltrerMultiPerso(_event: MatCheckboxChange): void
    {
        this.filtreMultiPerso.set(_event.checked);
    }

    protected OuvrirModalModifierMort(_mort: PersonnageMort): void
    {
        const DIALOG_REF = this.dialog.open(AjouterModifierMort, {
            width: this.estMobile ? '95%' : '50%',
            maxWidth: '100vw',
            data: _mort
        });

        DIALOG_REF.afterClosed().subscribe(estTrue =>
        {
            if (estTrue)
                this.Lister();
        });
    }

    protected SupprimerMort(_mort: PersonnageMort): void
    {
        this.dialogServ.Ouvrir(
            `Supprimer ${_mort.nom}`,
            `Confirmez-vous la suppression de ${_mort.nom} du Mur des Disparus ?`
        ).subscribe(retour =>
        {
            if (retour)
            {
                this.personnageServ.SupprimerMort(_mort.id).subscribe({
                    next: () =>
                    {
                        this.snackBarServ.Ok('Le personnage mort a été supprimé');
                        this.Lister();
                    }
                });
            }
        });
    }

    protected RetirerObjetCompte(_compte: CompteAdmin, _objet: Boutique): void
    {
        this.dialogServ.Ouvrir(
            `Retirer ${_objet.nom}`,
            `Confirmez-vous le retrait de ${_objet.nom} de l'inventaire du compte ${_compte.nomDiscord} ?`
        ).subscribe(retour =>
        {
            if (retour)
            {
                this.boutiqueServ.SupprimerObjetPersonnage(_compte.id, _objet.id).subscribe({
                    next: () =>
                    {
                        this.snackBarServ.Ok('Objet retiré du compte');
                        this.ListerComptes();
                    }
                });
            }
        });
    }

    protected OuvrirModalSupprimerCompte(_compte: CompteAdmin): void
    {
        const data: ModalSupprimerCompteData = {
            idCompte: _compte.id,
            nomCompte: _compte.nomPrincipal,
            nomDiscord: _compte.nomDiscord
        };

        const dialogRef = this.dialog.open(ModalSupprimerCompte, {
            width: this.estMobile ? '95%' : '560px',
            maxWidth: '95vw',
            disableClose: true,
            data
        });

        dialogRef.afterClosed().subscribe((supprime: boolean) =>
        {
            if (supprime)
            {
                this.ListerComptes();
                this.Lister();
            }
        });
    }

    protected EstMonPersonnage(_personnage: Personnage): boolean
    {
        return _personnage.id === this.idPersonnageConnecte || _personnage.idCompte === this.idPersonnageConnecte;
    }

    protected FiltrerPasValider(_event: MatCheckboxChange): void
    {
        this.pasValiderCheck.set(_event.checked);
    }

    protected FiltrerMesPersonnages(_event: MatCheckboxChange): void
    {
        this.filtreMesPersonnages.set(_event.checked);
    }

    protected FiltrerPnj(_event: MatCheckboxChange): void
    {
        this.filtrePnj.set(_event.checked);
    }

    protected UploadFichier(_idPersonnage: number, _fichier: File): void
    {
        this.fichierServ.Upload(_idPersonnage, ETypeRessource.Personnage, _fichier).subscribe({
            next: (url: string) => 
            {
                this.snackBarServ.Ok("Le fichier a été uploadé");
                this.listePersonnageCopie.update(x => 
                {
                    return x.map(p => 
                    {
                        // Permet de faire detecter le rafraichissement de l'image
                        if (p.id == _idPersonnage)
                            return { ...p, urlPhotoIdentite: `${url}?t=${new Date().getTime()}` }
                        
                        return p;
                    });
                });
            }
        });
    }

    protected OuvrirModalDeclarerMort(_personnage: Personnage): void
    {
        const DIALOG_REF = this.dialog.open(AjouterModifierPersonnage, { 
            width: this.estMobile ? "95%" : "50%", 
            maxWidth: "100vw",
            data: {
                modeMort: true,
                estValider: true,
                estFormateur: _personnage.estFormateur,
                nomDiscord: _personnage.nomDiscord,
                nbOperation: _personnage.nbOperation,
                nbPointBoutique: _personnage.nbPointBoutique,
                id: _personnage.id,
                groupeSanguin: _personnage.groupeSanguin,
                specialite: {
                    id: _personnage.specialite?.id ?? 0
                }
            } //as Personnage
        });

        DIALOG_REF.afterClosed().subscribe({
            next: (estTrue: boolean) =>
            {
                if(estTrue)
                    this.Lister();
            }
        });
    }

    protected OuvrirModalInformation(_personnage: Personnage): void
    {
        this.dialog.open(ModalInformation, {
            width: this.estMobile ? "95%" : "70%", 
            maxWidth: "100vw",
            data: _personnage
        });
    }

    protected OuvrirModalPersonnageParticiper(): void
    {
        const DIALOG_REF = this.dialog.open(ModalPersonnageParticiperOperation, {
            width: this.estMobile ? "95%" : "70%", 
            maxWidth: "100vw",
            data: this.listePersonnage()
        });

        DIALOG_REF.afterClosed().subscribe((retour) => {

            if(retour === true) 
                this.Lister();
        });
    }

    protected OuvrirModalAjouterPersonne(_personnage?: Personnage): void
    {
        const DIALOG_REF = this.dialog.open(AjouterModifierPersonnage, { 
            width: this.estMobile ? "95%" : "50%", 
            maxWidth: "100vw",
            data: _personnage
        });

        DIALOG_REF.afterClosed().subscribe({
            next: (estTrue: boolean) =>
            {
                if(estTrue)
                    this.Lister();
            }
        });
    }

    protected OuvrirModalCreerMonPersonnage(): void
    {
        const DIALOG_REF = this.dialog.open(AjouterModifierPersonnage, {
            width: this.estMobile ? "95%" : "50%",
            maxWidth: "100vw",
            data: { modeJoueur: true }
        });

        DIALOG_REF.afterClosed().subscribe({
            next: (estTrue: boolean) =>
            {
                if (estTrue)
                    this.Lister();
            }
        });
    }

    protected OuvrirModalSupprimer(_personnage: Personnage): void
    {
        const TITRE = `Supprimer ${_personnage.nom}`;
        const MESSAGE = `Confirmez-vous la suppression definitif de ${_personnage.nom}`;

        this.dialogServ.Ouvrir(TITRE, MESSAGE).subscribe({
            next: (retour) =>
            {
                if(retour)
                    this.Supprimer(_personnage.id);
            }
        });
    }

    private Supprimer(_idPersonnage: number): void
    {
        this.personnageServ.Supprimer(_idPersonnage).subscribe({
            next: () => {
                this.Lister();
                this.snackBarServ.Ok("Le personnage a été supprimé");
            }
        });
    }

    private Lister(): void
    {
        this.personnageServ.Lister().subscribe({
            next: (x) => 
            {
                this.listePersonnageCopie.set(x);
            }
        });

        this.personnageServ.ListerMort().subscribe({
            next: (morts) =>
            {
                this.listePersonnageMort.set(morts);
            }
        });

        if (this.vueComptes())
            this.ListerComptes();
    }

    private ListerComptes(): void
    {
        this.personnageServ.ListerComptes().subscribe({
            next: (comptes) => this.listeComptes.set(comptes)
        });
    }
}
