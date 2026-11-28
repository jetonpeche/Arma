import { Application, Circle, Container, Graphics, Sprite, Text, TextStyle, Texture, FederatedPointerEvent } from 'pixi.js';
import { EAppartenancePlanete, EStatusPlanete, ETypePlanete } from '@enums/EStatusPlanete';
import { PlaneteOrigine } from '@models/PlaneteOrigine';
import { Systeme } from '@models/Systeme';

export interface RouteVisuelle
{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    midX: number;
    midY: number;
    distance: string;
}

export interface CellulePeinteVisuelle
{
    cle: string;
    x: number;
    y: number;
    couleur: string;
}

export interface SecteurCentreVisuel
{
    nom: string;
    x: number;
    y: number;
    couleur: string;
}

export interface MacroSystemeExtra
{
    nbVaisseauxReparation: number;
    nbRapports: number;
}

export interface MicroPlaneteExtra
{
    nbVaisseauxReparation: number;
    nbRapports: number;
    estFiltreValide: boolean;
}

export interface CartePixiCallbacks
{
    onCameraChange: (panX: number, panY: number, echelle: number) => void;
    onClicSysteme: (systeme: Systeme) => void;
    onClicPlanete: (planete: PlaneteOrigine) => void;
    onDeplacerAstre: (astre: any, typeAstre: 'systeme' | 'planete', newX: number, newY: number) => void;
    onDebutEditionOrbite: (planete: PlaneteOrigine) => void;
    onClicOrbite: (event: Event, planete: PlaneteOrigine, indexOrbite: number) => void;
    onClicVide: (caseX: number, caseY: number, isRightClick: boolean, clientX: number, clientY: number) => void;
    onContextMenu: (caseX: number, caseY: number, clientX: number, clientY: number) => void;
    peutDragAstre: () => boolean;
    estEnEditionOrbite: () => boolean;
    estOutilOrbite: () => boolean;
    estModeEdition: () => boolean;
    getCouleurAppartenance: (appartenance: EAppartenancePlanete) => string;
    genererRochesCluster: (planeteId: number, densite: number) => { x: number; y: number; rotation: number; scale: number }[];
    genererRocheCeinture: (orbiteX: number, orbiteY: number, densite?: number) => { x: number; y: number; rotation: number; scale: number }[];
}

interface EtoileFond
{
    sprite: Sprite;
    baseX: number;
    baseY: number;
    baseAlpha: number;
    vitesseScintillement: number;
    phase: number;
    parallaxe: number;
}

interface NebuleuseFond
{
    g: Graphics;
    baseX: number;
    baseY: number;
    phase: number;
    parallaxe: number;
}

interface NoeudAnime
{
    type: 'halo' | 'etoile' | 'station' | 'asteroide' | 'anneau' | 'trou-noir' | 'guerre' | 'onde-guerre';
    rootNode: Container;
    target: Container;
    worldX: number;
    worldY: number;
    phase: number;
    vitesse: number;
    rochesCluster?: { sprite: Sprite; baseX: number; baseY: number; vitesseRot: number; phase: number; amp: number }[];
}

interface CometeFond
{
    g: Graphics;
    actif: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    vie: number;
    maxVie: number;
    prochainDelai: number;
}

interface NoeudCullable
{
    node: Container;
    worldX: number;
    worldY: number;
    label?: Text;
}

interface CeintureAnimee
{
    orbitGroup: Container;
    cx: number;
    cy: number;
    orbiteX: number;
    orbiteY: number;
    roches: { sprite: Sprite; angle: number; rayonOffsetX: number; rayonOffsetY: number; vitesse: number; vitesseRot: number }[];
}

export class CarteGalactiquePixi
{
    private app!: Application;
    private bgLayer = new Container();
    private viewportContainer = new Container();
    private gridGraphics = new Graphics();
    private sectorsGraphics = new Graphics();
    private secteurLabelsContainer = new Container();
    private routesGraphics = new Graphics();
    private highlightedRoutesGraphics = new Graphics();
    private routePulsesContainer = new Container();
    private routeLabelsContainer = new Container();
    private orbitsContainer = new Container();
    private nodesContainer = new Container();

    // Baked GPU textures (reused across all sprites for single-batch rendering)
    private starTextures: Texture[] = [];
    private rockTextures: Texture[] = [];
    private dustTexture!: Texture;
    private pulseTexture!: Texture;

    private etoilesFond: EtoileFond[] = [];
    private nebuleusesFond: NebuleuseFond[] = [];
    private cometesFond: CometeFond[] = [];
    private noeudsAnimes: NoeudAnime[] = [];
    private noeudsCullables: NoeudCullable[] = [];
    private ceinturesAnimees: CeintureAnimee[] = [];
    private routesActuelles: RouteVisuelle[] = [];
    private pulseSprites: Sprite[] = [];

    private panX = 0;
    private panY = 0;
    private echelle = 1;
    private readonly TAILLE_CASE = 100;
    private readonly NB_CASES = 100;

    // Smooth camera lerp
    private cameraLerpActif = false;
    private targetPanX = 0;
    private targetPanY = 0;
    private targetScale = 1;

    // Drag state for nodes
    private dragNode: { astre: any; type: 'systeme' | 'planete'; container: Container; startPointerX: number; startPointerY: number; startNodeX: number; startNodeY: number; moved: boolean } | null = null;
    private pointerDownSurNoeud = false;
    private temps = 0;
    private detruit = false;

    private readonly labelStyle = new TextStyle({
        fontFamily: 'Courier New, monospace',
        fontSize: 12,
        fontWeight: 'bold',
        fill: 0xe2e8f0,
        stroke: { color: 0x050814, width: 3 },
        letterSpacing: 1
    });

    private readonly distanceStyle = new TextStyle({
        fontFamily: 'Courier New, monospace',
        fontSize: 11,
        fontWeight: 'bold',
        fill: 0x38bdf8,
        stroke: { color: 0x050814, width: 3 }
    });

    constructor(
        private containerEl: HTMLElement,
        private callbacks: CartePixiCallbacks
    ) {}

    async init(): Promise<void>
    {
        this.app = new Application();
        await this.app.init({
            backgroundAlpha: 0,
            antialias: true,
            resolution: Math.min(window.devicePixelRatio || 1, 2),
            autoDensity: true,
            resizeTo: this.containerEl
        });

        if (this.detruit)
        {
            this.app.destroy(true);
            return;
        }

        this.app.canvas.style.display = 'block';
        this.app.canvas.style.width = '100%';
        this.app.canvas.style.height = '100%';
        this.containerEl.appendChild(this.app.canvas);

        this.genererTexturesPartagees();

        this.viewportContainer.addChild(
            this.gridGraphics,
            this.sectorsGraphics,
            this.secteurLabelsContainer,
            this.routesGraphics,
            this.highlightedRoutesGraphics,
            this.routePulsesContainer,
            this.routeLabelsContainer,
            this.orbitsContainer,
            this.nodesContainer
        );

        this.app.stage.addChild(this.bgLayer, this.viewportContainer);
        this.app.stage.eventMode = 'static';
        this.app.stage.hitArea = this.app.screen;

        this.app.stage.on('pointermove', (e: FederatedPointerEvent) => this.onStagePointerMove(e));
        this.app.stage.on('pointerup', () => this.onStagePointerUp());
        this.app.stage.on('pointerupoutside', () => this.onStagePointerUp());

        this.creerFondSpatial();
        this.dessinerGrille();

        this.app.ticker.add((ticker) => this.onTick(ticker.deltaMS));
    }

    destroy(): void
    {
        this.detruit = true;
        if (this.app)
        {
            for (const tex of this.starTextures)
                tex.destroy(true);
            for (const tex of this.rockTextures)
                tex.destroy(true);
            this.dustTexture?.destroy(true);
            this.pulseTexture?.destroy(true);
            this.app.destroy(true, { children: true, texture: false });
        }
    }

    private genererTexturesPartagees(): void
    {
        // 3 star textures (white, blue, gold)
        const starColors = [0xffffff, 0x93c5fd, 0xfde68a];
        for (const color of starColors)
        {
            const g = new Graphics();
            g.circle(4, 4, 2.2).fill({ color, alpha: 1 });
            this.starTextures.push(this.app.renderer.generateTexture(g));
            g.destroy();
        }

        // 4 sculpted multi-faceted asteroid rock textures with craters & lighting
        const rockShapes: number[][] = [
            [-7, -3, -4, -7, 2, -6, 7, -2, 6, 4, 1, 7, -5, 5, -8, 1],
            [-6, -5, 0, -8, 6, -4, 8, 1, 4, 6, -2, 7, -7, 3, -5, -1],
            [-8, -1, -3, -6, 4, -7, 7, -1, 5, 5, -1, 6, -6, 4],
            [-5, -6, 1, -7, 7, -3, 6, 3, 2, 7, -4, 6, -7, 1, -6, -3]
        ];

        for (let i = 0; i < rockShapes.length; i++)
        {
            const rg = new Graphics();
            const pts = rockShapes[i];
            // Base rock body (light neutral so tinting works cleanly)
            rg.poly(pts).fill({ color: 0xcbd5e1, alpha: 1 });
            // Shadow half for 3D depth
            rg.poly([pts[0], pts[1], 0, 0, pts[pts.length - 4], pts[pts.length - 3], pts[pts.length - 2], pts[pts.length - 1]])
                .fill({ color: 0x475569, alpha: 0.45 });
            // Lit ridge highlight
            rg.poly([pts[2], pts[3], pts[4], pts[5], pts[6], pts[7], 1, -1])
                .fill({ color: 0xffffff, alpha: 0.35 });
            // Craters
            rg.circle(-1.5, 1.5, 1.6).fill({ color: 0x334155, alpha: 0.5 });
            rg.circle(2.5, -1.5, 1.1).fill({ color: 0x334155, alpha: 0.4 });
            // Crisp edge
            rg.poly(pts).stroke({ color: 0xf8fafc, alpha: 0.25, width: 0.8 });

            this.rockTextures.push(this.app.renderer.generateTexture(rg));
            rg.destroy();
        }

        // Soft space dust / micro-debris texture for asteroid fields
        const dg = new Graphics();
        dg.circle(6, 6, 5).fill({ color: 0xffffff, alpha: 0.14 });
        dg.circle(6, 6, 2).fill({ color: 0xffffff, alpha: 0.45 });
        this.dustTexture = this.app.renderer.generateTexture(dg);
        dg.destroy();

        // Shared slipspace pulse glow texture
        const pg = new Graphics();
        pg.circle(8, 8, 7).fill({ color: 0x38bdf8, alpha: 0.35 });
        pg.circle(8, 8, 3.5).fill({ color: 0xe0f2fe, alpha: 0.95 });
        this.pulseTexture = this.app.renderer.generateTexture(pg);
        pg.destroy();
    }

    setCamera(panX: number, panY: number, echelle: number, smooth = false): void
    {
        if (smooth)
        {
            this.targetPanX = panX;
            this.targetPanY = panY;
            this.targetScale = echelle;
            this.cameraLerpActif = true;
        }
        else
        {
            this.cameraLerpActif = false;
            this.panX = panX;
            this.panY = panY;
            this.echelle = echelle;
            this.appliquerTransformCamera();
        }
    }

    stopperLerpCamera(): void
    {
        this.cameraLerpActif = false;
    }

    getCamera(): { panX: number; panY: number; echelle: number }
    {
        return { panX: this.panX, panY: this.panY, echelle: this.echelle };
    }

    estEnDragNoeud(): boolean
    {
        return this.dragNode !== null || this.pointerDownSurNoeud;
    }

    clearPointerDownNoeud(): void
    {
        this.pointerDownSurNoeud = false;
    }

    screenToGrid(clientX: number, clientY: number): { caseX: number; caseY: number }
    {
        const rect = this.containerEl.getBoundingClientRect();
        const xReel = (clientX - rect.left - this.panX) / this.echelle;
        const yReel = (clientY - rect.top - this.panY) / this.echelle;
        return {
            caseX: Math.floor(xReel / this.TAILLE_CASE) + 1,
            caseY: Math.floor(yReel / this.TAILLE_CASE) + 1
        };
    }

    private appliquerTransformCamera(): void
    {
        this.viewportContainer.position.set(this.panX, this.panY);
        this.viewportContainer.scale.set(this.echelle);
    }

    private creerFondSpatial(): void
    {
        const w = Math.max(this.containerEl.clientWidth, 1920);
        const h = Math.max(this.containerEl.clientHeight, 1080);

        const couleursNebuleuse = [0x0ea5e9, 0x6366f1, 0x8b5cf6, 0x0284c7];
        for (let i = 0; i < 6; i++)
        {
            const g = new Graphics();
            const rayon = 220 + (i * 55);
            g.circle(0, 0, rayon).fill({ color: couleursNebuleuse[i % couleursNebuleuse.length], alpha: 0.045 });
            g.circle(0, 0, rayon * 0.6).fill({ color: couleursNebuleuse[(i + 1) % couleursNebuleuse.length], alpha: 0.035 });
            const baseX = ((i * 397) % w);
            const baseY = ((i * 271) % h);
            g.position.set(baseX, baseY);
            this.bgLayer.addChild(g);
            this.nebuleusesFond.push({ g, baseX, baseY, phase: i * 1.3, parallaxe: 0.04 + (i % 2) * 0.02 });
        }

        // Batched star sprites sharing 3 GPU textures
        for (let i = 0; i < 220; i++)
        {
            const proche = i >= 150;
            const texIdx = i % 11 === 0 ? 1 : (i % 17 === 0 ? 2 : 0);
            const sprite = new Sprite(this.starTextures[texIdx]);
            sprite.anchor.set(0.5);
            const scale = proche ? 0.65 + (i % 3) * 0.25 : 0.35 + (i % 2) * 0.2;
            sprite.scale.set(scale);

            const baseX = ((i * 7919) % (w + 400)) - 200;
            const baseY = ((i * 6271) % (h + 400)) - 200;
            sprite.position.set(baseX, baseY);
            this.bgLayer.addChild(sprite);

            this.etoilesFond.push({
                sprite,
                baseX,
                baseY,
                baseAlpha: proche ? 0.55 + (i % 5) * 0.09 : 0.25 + (i % 4) * 0.08,
                vitesseScintillement: 1.2 + (i % 7) * 0.45,
                phase: i * 0.73,
                parallaxe: proche ? 0.22 : 0.09
            });
        }

        // Cometes / meteores rares
        for (let i = 0; i < 2; i++)
        {
            const g = new Graphics();
            g.moveTo(0, 0).lineTo(-42, -16).stroke({ color: 0xe0f2fe, alpha: 0.75, width: 2 });
            g.circle(0, 0, 2.2).fill({ color: 0xffffff, alpha: 1 });
            g.visible = false;
            this.bgLayer.addChild(g);
            this.cometesFond.push({
                g,
                actif: false,
                x: 0,
                y: 0,
                vx: 0,
                vy: 0,
                vie: 0,
                maxVie: 1.8,
                prochainDelai: 4 + i * 7
            });
        }
    }

    private dessinerGrille(): void
    {
        this.gridGraphics.clear();
        const total = this.NB_CASES * this.TAILLE_CASE;

        for (let i = 0; i <= this.NB_CASES; i++)
        {
            const pos = i * this.TAILLE_CASE;
            const majeur = i % 5 === 0;
            this.gridGraphics.moveTo(pos, 0).lineTo(pos, total);
            this.gridGraphics.moveTo(0, pos).lineTo(total, pos);
            this.gridGraphics.stroke({
                color: majeur ? 0x38bdf8 : 0x1e293b,
                alpha: majeur ? 0.14 : 0.08,
                width: 1
            });
        }
    }

    mettreAJourSecteurs(cellules: CellulePeinteVisuelle[], centres: SecteurCentreVisuel[] = []): void
    {
        this.sectorsGraphics.clear();
        for (const cell of cellules)
        {
            const hex = this.parseHexColor(cell.couleur);
            if (hex === null)
                continue;

            const x = (cell.x - 1) * this.TAILLE_CASE;
            const y = (cell.y - 1) * this.TAILLE_CASE;
            this.sectorsGraphics
                .rect(x + 1, y + 1, this.TAILLE_CASE - 2, this.TAILLE_CASE - 2)
                .fill({ color: hex, alpha: 0.22 })
                .stroke({ color: hex, alpha: 0.45, width: 1 });
        }

        this.secteurLabelsContainer.removeChildren().forEach(c => c.destroy());
        for (const centre of centres)
        {
            const hex = this.parseHexColor(centre.couleur) ?? 0x94a3b8;
            const style = new TextStyle({
                fontFamily: 'Courier New, monospace',
                fontSize: 38,
                fontWeight: 'bold',
                fill: 0xf8fafc,
                stroke: { color: 0x050814, width: 8 },
                dropShadow: {
                    color: hex,
                    alpha: 0.9,
                    blur: 8,
                    distance: 0
                },
                letterSpacing: 5
            });
            const label = new Text({ text: centre.nom.toUpperCase(), style });
            label.anchor.set(0.5);
            label.alpha = 0.92;
            label.position.set(centre.x, centre.y);
            this.secteurLabelsContainer.addChild(label);
        }
    }

    mettreAJourCheminSurligne(chemin: RouteVisuelle[]): void
    {
        this.highlightedRoutesGraphics.clear();
        for (const r of chemin)
        {
            this.highlightedRoutesGraphics
                .moveTo(r.x1, r.y1)
                .lineTo(r.x2, r.y2)
                .stroke({ color: 0xfacc15, alpha: 0.3, width: 10 });
            this.highlightedRoutesGraphics
                .moveTo(r.x1, r.y1)
                .lineTo(r.x2, r.y2)
                .stroke({ color: 0xfef08a, alpha: 0.95, width: 3.5 });
        }
    }

    mettreAJourRoutes(routes: RouteVisuelle[], estPlanete: boolean): void
    {
        this.routesActuelles = routes;
        this.routesGraphics.clear();
        this.routeLabelsContainer.removeChildren().forEach(c => c.destroy());

        const couleur = estPlanete ? 0x38bdf8 : 0x00a8ff;
        for (const r of routes)
        {
            this.routesGraphics
                .moveTo(r.x1, r.y1)
                .lineTo(r.x2, r.y2)
                .stroke({ color: couleur, alpha: 0.45, width: 2 });

            if (r.distance)
            {
                const label = new Text({ text: r.distance, style: this.distanceStyle });
                label.anchor.set(0.5);
                label.position.set(r.midX, r.midY - 10);
                this.routeLabelsContainer.addChild(label);
            }
        }

        // Sync pooled pulse sprites to match route count
        while (this.pulseSprites.length < routes.length)
        {
            const s = new Sprite(this.pulseTexture);
            s.anchor.set(0.5);
            this.routePulsesContainer.addChild(s);
            this.pulseSprites.push(s);
        }
        for (let i = 0; i < this.pulseSprites.length; i++)
        {
            this.pulseSprites[i].visible = i < routes.length;
        }
    }

    mettreAJourVueMacro(
        systemes: Systeme[],
        systemeSelectionneId: number | null,
        extras: Map<number, MacroSystemeExtra> = new Map()
    ): void
    {
        this.orbitsContainer.removeChildren().forEach(c => c.destroy({ children: true }));
        this.ceinturesAnimees = [];
        this.reconstruireNoeudsMacro(systemes, systemeSelectionneId, extras);
    }

    mettreAJourVueMicro(
        planetes: PlaneteOrigine[],
        planeteSelectionneRouteId: number | null,
        astreDetailsId: number | null,
        extras: Map<number, MicroPlaneteExtra> = new Map()
    ): void
    {
        this.reconstruireOrbites(planetes);
        this.reconstruireNoeudsMicro(planetes, planeteSelectionneRouteId, astreDetailsId, extras);
    }

    private reconstruireOrbites(planetes: PlaneteOrigine[]): void
    {
        this.orbitsContainer.removeChildren().forEach(c => c.destroy({ children: true }));
        this.ceinturesAnimees = [];

        for (const planete of planetes)
        {
            if (!planete.listeOrbite?.length)
                continue;

            const cx = (planete.positionX - 1) * this.TAILLE_CASE + this.TAILLE_CASE / 2;
            const cy = (planete.positionY - 1) * this.TAILLE_CASE + this.TAILLE_CASE / 2;
            const couleur = this.parseHexColor(this.callbacks.getCouleurAppartenance(planete.appartenance)) ?? 0x00a8ff;

            planete.listeOrbite.forEach((orbite, index) =>
            {
                const rx = (orbite.orbiteX || 0) / 2;
                const ry = (orbite.orbiteY || orbite.orbiteX || 0) / 2;
                if (rx <= 0 || ry <= 0)
                    return;

                const orbitGroup = new Container();
                const ox = cx + (orbite.orbiteDecalageX || 0);
                const oy = cy + (orbite.orbiteDecalageY || 0);
                orbitGroup.position.set(ox, oy);
                orbitGroup.rotation = ((orbite.orbiteAngle || 0) * Math.PI) / 180;

                const hitbox = new Graphics();
                hitbox.ellipse(0, 0, rx, ry).stroke({ color: 0xffffff, alpha: 0.001, width: 22 });
                hitbox.eventMode = 'static';
                hitbox.cursor = 'pointer';
                hitbox.on('pointerdown', (e: FederatedPointerEvent) =>
                {
                    if (e.button !== 0)
                        return;
                    e.stopPropagation();
                    this.callbacks.onClicOrbite(e.nativeEvent as unknown as Event, planete, index);
                });
                orbitGroup.addChild(hitbox);

                if (orbite.estCeintureAsteroide)
                {
                    const guide = new Graphics();
                    guide.ellipse(0, 0, rx, ry).stroke({ color: couleur, alpha: 0.2, width: 1 });
                    orbitGroup.addChild(guide);

                    const rochesData = this.callbacks.genererRocheCeinture(orbite.orbiteX, orbite.orbiteY, orbite.densite);
                    const rochesAnimees: CeintureAnimee['roches'] = [];

                    rochesData.forEach((r, idx) =>
                    {
                        const estPoussiere = idx % 4 === 0;
                        const tex = estPoussiere
                            ? this.dustTexture
                            : this.rockTextures[idx % this.rockTextures.length];
                        const sprite = new Sprite(tex);
                        sprite.anchor.set(0.5);
                        sprite.tint = estPoussiere ? couleur : (idx % 3 === 0 ? 0x94a3b8 : 0xcbd5e1);
                        sprite.alpha = estPoussiere ? 0.5 : 0.88;
                        sprite.scale.set((estPoussiere ? 1.1 : 0.48) * r.scale);
                        sprite.position.set(r.x, r.y);
                        sprite.rotation = (r.rotation * Math.PI) / 180;
                        orbitGroup.addChild(sprite);

                        const angle = (idx / rochesData.length) * Math.PI * 2;
                        const baseX = Math.cos(angle) * rx;
                        const baseY = Math.sin(angle) * ry;
                        rochesAnimees.push({
                            sprite,
                            angle,
                            rayonOffsetX: r.x - baseX,
                            rayonOffsetY: r.y - baseY,
                            vitesse: 0.035 + (idx % 5) * 0.006,
                            vitesseRot: (idx % 2 === 0 ? 1 : -1) * (0.25 + (idx % 4) * 0.15)
                        });
                    });

                    this.ceinturesAnimees.push({ orbitGroup, cx: ox, cy: oy, orbiteX: rx, orbiteY: ry, roches: rochesAnimees });
                }
                else
                {
                    const visuel = new Graphics();
                    visuel.ellipse(0, 0, rx, ry).stroke({ color: couleur, alpha: 0.55, width: 1.5 });
                    orbitGroup.addChild(visuel);
                }

                this.orbitsContainer.addChild(orbitGroup);
            });
        }
    }

    private reconstruireNoeudsMacro(
        systemes: Systeme[],
        systemeSelectionneId: number | null,
        extras: Map<number, MacroSystemeExtra>
    ): void
    {
        this.nodesContainer.removeChildren().forEach(c => c.destroy({ children: true }));
        this.noeudsAnimes = [];
        this.noeudsCullables = [];

        for (let i = 0; i < systemes.length; i++)
        {
            const sys = systemes[i];
            const extra = extras.get(sys.id);
            const node = new Container();
            const px = (sys.positionX - 1) * this.TAILLE_CASE + this.TAILLE_CASE / 2;
            const py = (sys.positionY - 1) * this.TAILLE_CASE + this.TAILLE_CASE / 2;
            node.position.set(px, py);
            node.eventMode = 'static';
            node.hitArea = new Circle(0, 0, 34);
            node.cursor = 'pointer';

            // 1. Anneau radar tactique rotatif avec repères cardinaux
            const radarRing = new Graphics();
            radarRing.circle(0, 0, 21).stroke({ color: 0x38bdf8, alpha: 0.35, width: 1.2 });
            for (let t = 0; t < 4; t++)
            {
                const ang = (t * Math.PI) / 2;
                radarRing.moveTo(Math.cos(ang) * 18, Math.sin(ang) * 18)
                    .lineTo(Math.cos(ang) * 24, Math.sin(ang) * 24)
                    .stroke({ color: 0x7dd3fc, alpha: 0.7, width: 1.5 });
            }
            node.addChild(radarRing);
            this.noeudsAnimes.push({ type: 'halo', rootNode: node, target: radarRing, worldX: px, worldY: py, phase: i * 0.5, vitesse: 0.28 });

            // 2. Couronne stellaire pulsante + croix de diffraction
            const halo = new Graphics();
            halo.circle(0, 0, 17).fill({ color: 0x0ea5e9, alpha: 0.16 });
            halo.circle(0, 0, 11).fill({ color: 0x38bdf8, alpha: 0.28 });
            halo.moveTo(-16, 0).lineTo(16, 0).stroke({ color: 0xe0f2fe, alpha: 0.45, width: 1.2 });
            halo.moveTo(0, -16).lineTo(0, 16).stroke({ color: 0xe0f2fe, alpha: 0.45, width: 1.2 });
            node.addChild(halo);
            this.noeudsAnimes.push({ type: 'etoile', rootNode: node, target: halo, worldX: px, worldY: py, phase: i * 0.8, vitesse: 2.0 });

            // 3. Micro-planète en orbite autour du système
            const orbiterPivot = new Container();
            const orbiter = new Graphics();
            orbiter.circle(15, 0, 2.2).fill({ color: 0xe0f2fe, alpha: 0.9 });
            orbiterPivot.addChild(orbiter);
            orbiterPivot.rotation = i * 1.1;
            node.addChild(orbiterPivot);
            this.noeudsAnimes.push({ type: 'station', rootNode: node, target: orbiterPivot, worldX: px, worldY: py, phase: i, vitesse: 0.65 });

            // 4. Cœur stellaire brillant
            const core = new Graphics();
            core.circle(0, 0, 7.5).fill({ color: 0x38bdf8, alpha: 1 });
            core.circle(0, 0, 4.5).fill({ color: 0xe0f2fe, alpha: 0.95 });
            core.circle(-1.5, -1.5, 2.2).fill({ color: 0xffffff, alpha: 1 });
            node.addChild(core);

            if (extra && extra.nbVaisseauxReparation > 0)
            {
                const shipPivot = new Container();
                const shipIcon = new Graphics();
                shipIcon.poly([0, -5, 4, 4, 0, 2, -4, 4]).fill({ color: 0xf59e0b, alpha: 1 });
                shipIcon.position.set(27, 0);
                shipPivot.addChild(shipIcon);
                node.addChild(shipPivot);
                this.noeudsAnimes.push({ type: 'station', rootNode: node, target: shipPivot, worldX: px, worldY: py, phase: i, vitesse: -0.9 });
            }

            if (systemeSelectionneId === sys.id)
            {
                const sel = new Graphics();
                sel.circle(0, 0, 27).stroke({ color: 0xfacc15, alpha: 0.95, width: 2 });
                node.addChild(sel);
            }

            const label = new Text({ text: sys.nom.toUpperCase(), style: this.labelStyle });
            label.anchor.set(0.5, 0);
            label.position.set(0, 24);
            node.addChild(label);

            this.noeudsCullables.push({ node, worldX: px, worldY: py, label });
            this.attacherInteractionsNoeud(node, sys, 'systeme', () => this.callbacks.onClicSysteme(sys));
            this.nodesContainer.addChild(node);
        }
    }

    private reconstruireNoeudsMicro(
        planetes: PlaneteOrigine[],
        planeteSelectionneRouteId: number | null,
        astreDetailsId: number | null,
        extras: Map<number, MicroPlaneteExtra>
    ): void
    {
        this.nodesContainer.removeChildren().forEach(c => c.destroy({ children: true }));
        this.noeudsAnimes = [];
        this.noeudsCullables = [];

        for (let i = 0; i < planetes.length; i++)
        {
            const p = planetes[i];
            const extra = extras.get(p.id);
            const node = new Container();
            if (extra && !extra.estFiltreValide)
                node.alpha = 0.2;
            const px = (p.positionX - 1) * this.TAILLE_CASE + this.TAILLE_CASE / 2;
            const py = (p.positionY - 1) * this.TAILLE_CASE + this.TAILLE_CASE / 2;
            node.position.set(px, py);
            node.eventMode = 'static';
            node.hitArea = new Circle(0, 0, 34);
            node.cursor = 'pointer';

            const couleur = this.parseHexColor(this.callbacks.getCouleurAppartenance(p.appartenance)) ?? 0x7f8fa6;

            this.dessinerAstre(node, p, couleur, i, px, py);

            if (p.statut === EStatusPlanete.EnGuerre)
            {
                const guerre = new Graphics();
                guerre.circle(0, 0, 26).stroke({ color: 0xe84118, alpha: 0.85, width: 2 });
                node.addChild(guerre);
                this.noeudsAnimes.push({ type: 'guerre', rootNode: node, target: guerre, worldX: px, worldY: py, phase: i * 0.6, vitesse: 4 });

                const onde = new Graphics();
                onde.circle(0, 0, 26).stroke({ color: 0xef4444, alpha: 0.8, width: 2 });
                node.addChild(onde);
                this.noeudsAnimes.push({ type: 'onde-guerre', rootNode: node, target: onde, worldX: px, worldY: py, phase: i * 0.4, vitesse: 1.1 });
            }
            else if (p.statut === EStatusPlanete.Vitrifier || p.statut === EStatusPlanete.VitrifierPartielle)
            {
                const vit = new Graphics();
                vit.circle(0, 0, 23).stroke({ color: 0xf97316, alpha: 0.75, width: 2 });
                vit.circle(0, 0, 17).fill({ color: 0xea580c, alpha: 0.14 });
                node.addChild(vit);
                this.noeudsAnimes.push({ type: 'guerre', rootNode: node, target: vit, worldX: px, worldY: py, phase: i * 0.5, vitesse: 2.2 });
            }

            if (p.peutReparerVaisseau)
            {
                const shipyard = new Graphics();
                shipyard.circle(0, 0, 22).stroke({ color: 0x22c55e, alpha: 0.75, width: 1.5 });
                shipyard.rect(-2, -25, 4, 4).fill({ color: 0x22c55e, alpha: 0.95 });
                node.addChild(shipyard);
            }

            if (extra && extra.nbVaisseauxReparation > 0)
            {
                const shipPivot = new Container();
                const shipIcon = new Graphics();
                shipIcon.poly([0, -5, 4, 4, 0, 2, -4, 4]).fill({ color: 0xf59e0b, alpha: 1 });
                shipIcon.position.set(29, 0);
                shipPivot.addChild(shipIcon);
                node.addChild(shipPivot);
                this.noeudsAnimes.push({ type: 'station', rootNode: node, target: shipPivot, worldX: px, worldY: py, phase: i, vitesse: -1.1 });
            }

            if (extra && extra.nbRapports > 0)
            {
                const pip = new Graphics();
                pip.circle(18, -18, 4.5).fill({ color: 0x38bdf8, alpha: 0.95 }).stroke({ color: 0x050814, width: 1.5 });
                node.addChild(pip);
            }

            if (planeteSelectionneRouteId === p.id || astreDetailsId === p.id)
            {
                const sel = new Graphics();
                sel.circle(0, 0, 29).stroke({ color: 0xfacc15, alpha: 0.95, width: 2 });
                node.addChild(sel);
            }

            let label: Text | undefined;
            if (p.nom)
            {
                label = new Text({ text: p.nom.toUpperCase(), style: this.labelStyle });
                label.anchor.set(0.5, 0);
                label.position.set(0, 24);
                node.addChild(label);
            }

            this.noeudsCullables.push({ node, worldX: px, worldY: py, label });
            this.attacherInteractionsNoeud(node, p, 'planete', () =>
            {
                if (this.callbacks.estModeEdition() && this.callbacks.estOutilOrbite())
                    return;
                this.callbacks.onClicPlanete(p);
            });

            this.nodesContainer.addChild(node);
        }
    }

    private dessinerAstre(node: Container, p: PlaneteOrigine, couleur: number, idx: number, px: number, py: number): void
    {
        switch (p.type)
        {
            case ETypePlanete.Halo:
            {
                const glow = new Graphics();
                glow.circle(0, 0, 22).fill({ color: couleur, alpha: 0.1 });
                node.addChild(glow);

                const ring = new Graphics();
                // Anneau métallique externe + bande interne lumineuse
                ring.circle(0, 0, 19).stroke({ color: 0x94a3b8, width: 4.5, alpha: 0.95 });
                ring.circle(0, 0, 16.5).stroke({ color: couleur, width: 2, alpha: 0.95 });
                ring.circle(0, 0, 14).stroke({ color: 0xffffff, width: 1, alpha: 0.65 });
                // Segments technologiques Forerunner
                for (let a = 0; a < 8; a++)
                {
                    const ang = (a * Math.PI) / 4;
                    ring.moveTo(Math.cos(ang) * 14, Math.sin(ang) * 14)
                        .lineTo(Math.cos(ang) * 21.5, Math.sin(ang) * 21.5)
                        .stroke({ color: 0x050814, width: a % 2 === 0 ? 2 : 1 });
                }
                node.addChild(ring);
                this.noeudsAnimes.push({ type: 'halo', rootNode: node, target: ring, worldX: px, worldY: py, phase: idx, vitesse: 0.35 });
                break;
            }
            case ETypePlanete.Soleil:
            case ETypePlanete.NaineBlanche:
            case ETypePlanete.NaineRouge:
            case ETypePlanete.GeanteRouge:
            case ETypePlanete.SupergeanteBleue:
            {
                const estGeante = p.type === ETypePlanete.GeanteRouge || p.type === ETypePlanete.SupergeanteBleue;
                const rayon = estGeante ? 21 : (p.type === ETypePlanete.NaineBlanche ? 12 : 16);
                const starColor = p.type === ETypePlanete.NaineBlanche ? 0xe0f2fe
                    : p.type === ETypePlanete.NaineRouge ? 0xef4444
                    : p.type === ETypePlanete.GeanteRouge ? 0xf97316
                    : p.type === ETypePlanete.SupergeanteBleue ? 0x38bdf8
                    : (couleur === 0x7f8fa6 ? 0xfacc15 : couleur);

                // Couronne pulsante + rayons solaires rotatifs
                const corona = new Graphics();
                corona.circle(0, 0, rayon + 15).fill({ color: starColor, alpha: 0.12 });
                corona.circle(0, 0, rayon + 8).fill({ color: starColor, alpha: 0.28 });
                corona.circle(0, 0, rayon + 3).fill({ color: starColor, alpha: 0.5 });
                for (let r = 0; r < 6; r++)
                {
                    const ang = (r * Math.PI) / 3;
                    corona.moveTo(Math.cos(ang) * (rayon - 2), Math.sin(ang) * (rayon - 2))
                        .lineTo(Math.cos(ang) * (rayon + 14), Math.sin(ang) * (rayon + 14))
                        .stroke({ color: starColor, alpha: 0.45, width: 2.5 });
                }
                node.addChild(corona);
                this.noeudsAnimes.push({ type: 'etoile', rootNode: node, target: corona, worldX: px, worldY: py, phase: idx, vitesse: 2.2 });

                const sun = new Graphics();
                sun.circle(0, 0, rayon).fill({ color: starColor, alpha: 1 });
                sun.circle(-rayon * 0.15, -rayon * 0.15, rayon * 0.65).fill({ color: 0xffffff, alpha: 0.55 });
                sun.circle(-rayon * 0.2, -rayon * 0.2, rayon * 0.35).fill({ color: 0xffffff, alpha: 0.85 });
                node.addChild(sun);
                break;
            }
            case ETypePlanete.StationCivil:
            case ETypePlanete.StationMilitaire:
            {
                const aura = new Graphics();
                aura.circle(0, 0, 20).fill({ color: couleur, alpha: 0.1 });
                node.addChild(aura);

                const station = new Graphics();
                if (p.type === ETypePlanete.StationMilitaire)
                {
                    // Croiseur / Bastion polygonal avec bras d'arrimage
                    station.poly([0, -16, 6, -6, 16, 0, 6, 6, 0, 16, -6, 6, -16, 0, -6, -6])
                        .fill({ color: couleur, alpha: 0.95 })
                        .stroke({ color: 0xffffff, width: 1.5, alpha: 0.8 });
                    station.circle(0, 0, 5).fill({ color: 0x0f172a, alpha: 0.9 }).stroke({ color: 0xffffff, width: 1, alpha: 0.9 });
                    station.circle(0, 0, 2).fill({ color: 0x38bdf8, alpha: 1 });
                }
                else
                {
                    // Station civile avec panneaux solaires / modules
                    station.rect(-15, -2.5, 30, 5).fill({ color: 0x94a3b8, alpha: 0.9 });
                    station.rect(-2.5, -15, 5, 30).fill({ color: 0x94a3b8, alpha: 0.9 });
                    station.circle(0, 0, 8).fill({ color: couleur, alpha: 0.95 }).stroke({ color: 0xffffff, width: 1.5, alpha: 0.8 });
                    station.circle(0, 0, 3).fill({ color: 0xffffff, alpha: 0.85 });
                }
                node.addChild(station);
                this.noeudsAnimes.push({ type: 'station', rootNode: node, target: station, worldX: px, worldY: py, phase: idx, vitesse: 0.25 });
                break;
            }
            case ETypePlanete.Asteroide:
            {
                const cluster = new Container();
                const halo = new Graphics();
                halo.circle(0, 0, 26).fill({ color: couleur, alpha: 0.08 });
                cluster.addChild(halo);

                const roches = this.callbacks.genererRochesCluster(p.id, p.densite ?? 2);
                const rochesCluster: NonNullable<NoeudAnime['rochesCluster']> = [];

                roches.forEach((r, rIdx) =>
                {
                    const estPoussiere = rIdx % 4 === 0;
                    const tex = estPoussiere
                        ? this.dustTexture
                        : this.rockTextures[rIdx % this.rockTextures.length];
                    const sprite = new Sprite(tex);
                    sprite.anchor.set(0.5);
                    sprite.tint = estPoussiere ? couleur : (couleur === 0x7f8fa6 ? 0xcbd5e1 : couleur);
                    sprite.alpha = estPoussiere ? 0.55 : 0.9;
                    sprite.scale.set((estPoussiere ? 1.2 : 0.55) * r.scale);
                    sprite.position.set(r.x, r.y);
                    sprite.rotation = (r.rotation * Math.PI) / 180;
                    cluster.addChild(sprite);

                    rochesCluster.push({
                        sprite,
                        baseX: r.x,
                        baseY: r.y,
                        vitesseRot: (rIdx % 2 === 0 ? 1 : -1) * (0.3 + (rIdx % 5) * 0.14),
                        phase: rIdx * 0.9,
                        amp: 1.5 + (rIdx % 3) * 0.8
                    });
                });

                node.addChild(cluster);
                this.noeudsAnimes.push({
                    type: 'asteroide',
                    rootNode: node,
                    target: cluster,
                    worldX: px,
                    worldY: py,
                    phase: idx,
                    vitesse: 0.06,
                    rochesCluster
                });
                break;
            }
            case ETypePlanete.Lune:
            {
                const moon = new Graphics();
                moon.circle(0, 0, 9.5).fill({ color: couleur, alpha: 0.95 });
                // Croissant d'ombre + cratères + reflet
                moon.arc(0, 0, 9.5, -Math.PI * 0.35, Math.PI * 0.65).fill({ color: 0x050814, alpha: 0.38 });
                moon.circle(-3, -2, 2.2).fill({ color: 0x0f172a, alpha: 0.35 });
                moon.circle(2.5, 2.5, 1.6).fill({ color: 0x0f172a, alpha: 0.35 });
                moon.circle(-1, 3.5, 1.2).fill({ color: 0x0f172a, alpha: 0.3 });
                moon.circle(-3.5, -3.5, 3).fill({ color: 0xffffff, alpha: 0.2 });
                moon.circle(0, 0, 9.5).stroke({ color: 0xffffff, alpha: 0.4, width: 1 });
                node.addChild(moon);
                break;
            }
            case ETypePlanete.GeanteGazeuse:
            case ETypePlanete.GeanteGazeuseAnneaux:
            case ETypePlanete.NaineGazeuse:
            {
                const r = p.type === ETypePlanete.NaineGazeuse ? 12 : 17;
                const atmo = new Graphics();
                atmo.circle(0, 0, r + 4).fill({ color: couleur, alpha: 0.16 });
                node.addChild(atmo);

                if (p.type === ETypePlanete.GeanteGazeuseAnneaux)
                {
                    const backRing = new Graphics();
                    backRing.ellipse(0, 0, r * 2.0, r * 0.58).stroke({ color: couleur, alpha: 0.5, width: 4 });
                    backRing.ellipse(0, 0, r * 1.65, r * 0.46).stroke({ color: 0xffffff, alpha: 0.35, width: 1.5 });
                    backRing.rotation = -0.35;
                    node.addChild(backRing);
                }

                const gas = new Graphics();
                gas.circle(0, 0, r).fill({ color: couleur, alpha: 0.95 });
                // Bandes atmosphériques & tempête
                gas.ellipse(0, -r * 0.38, r * 0.78, r * 0.14).fill({ color: 0xffffff, alpha: 0.2 });
                gas.ellipse(0, -r * 0.08, r * 0.92, r * 0.16).fill({ color: 0x000000, alpha: 0.16 });
                gas.ellipse(0, r * 0.25, r * 0.85, r * 0.14).fill({ color: 0xffffff, alpha: 0.14 });
                gas.ellipse(-r * 0.25, r * 0.12, r * 0.22, r * 0.12).fill({ color: 0xffffff, alpha: 0.28 });
                // Ombre de terminateur + contour atmosphérique
                gas.arc(0, 0, r, -Math.PI * 0.3, Math.PI * 0.7).fill({ color: 0x050814, alpha: 0.32 });
                gas.circle(0, 0, r).stroke({ color: 0xffffff, alpha: 0.35, width: 1.2 });
                node.addChild(gas);

                if (p.type === ETypePlanete.GeanteGazeuseAnneaux)
                {
                    const frontRing = new Graphics();
                    frontRing.arc(0, 0, r * 2.0, 0, Math.PI).stroke({ color: couleur, alpha: 0.9, width: 3.5 });
                    frontRing.scale.y = 0.29;
                    frontRing.rotation = -0.35;
                    node.addChild(frontRing);
                    this.noeudsAnimes.push({ type: 'anneau', rootNode: node, target: frontRing, worldX: px, worldY: py, phase: idx, vitesse: 0.5 });
                }
                break;
            }
            case ETypePlanete.TrouNoir:
            {
                const lensing = new Graphics();
                lensing.circle(0, 0, 26).fill({ color: 0xf97316, alpha: 0.15 });
                lensing.circle(0, 0, 19).stroke({ color: 0xfdba74, alpha: 0.45, width: 1.5 });
                node.addChild(lensing);

                const disk = new Graphics();
                disk.ellipse(0, 0, 28, 10).stroke({ color: 0xea580c, alpha: 0.85, width: 4 });
                disk.ellipse(0, 0, 22, 7.5).stroke({ color: 0xfef08a, alpha: 0.95, width: 2 });
                node.addChild(disk);
                this.noeudsAnimes.push({ type: 'trou-noir', rootNode: node, target: disk, worldX: px, worldY: py, phase: idx, vitesse: 1.6 });

                const bh = new Graphics();
                bh.circle(0, 0, 12.5).fill({ color: 0x000000, alpha: 1 }).stroke({ color: 0xfef08a, width: 1.8, alpha: 0.9 });
                node.addChild(bh);
                break;
            }
            default:
            {
                // Planète tellurique standard : halo atmosphérique + relief + terminateur
                const atmo = new Graphics();
                atmo.circle(0, 0, 18).fill({ color: couleur, alpha: 0.18 });
                node.addChild(atmo);

                const planet = new Graphics();
                planet.circle(0, 0, 14.5).fill({ color: couleur, alpha: 0.95 });
                // Relief / nuages subtils
                planet.ellipse(-3, -4, 6, 3).fill({ color: 0xffffff, alpha: 0.16 });
                planet.ellipse(4, 3, 5, 2.5).fill({ color: 0x0f172a, alpha: 0.22 });
                // Ombre côté nuit
                planet.arc(0, 0, 14.5, -Math.PI * 0.3, Math.PI * 0.7).fill({ color: 0x050814, alpha: 0.38 });
                // Reflet spéculaire + liseré atmosphérique
                planet.circle(-5, -5, 4.5).fill({ color: 0xffffff, alpha: 0.25 });
                planet.circle(0, 0, 14.5).stroke({ color: 0xffffff, alpha: 0.45, width: 1.4 });
                node.addChild(planet);
                break;
            }
        }
    }

    private attacherInteractionsNoeud(
        node: Container,
        astre: any,
        type: 'systeme' | 'planete',
        onClick: () => void
    ): void
    {
        let downX = 0;
        let downY = 0;

        node.on('pointerdown', (e: FederatedPointerEvent) =>
        {
            if (e.button !== 0)
                return;

            this.pointerDownSurNoeud = true;
            downX = e.globalX;
            downY = e.globalY;

            if (type === 'planete' && this.callbacks.estModeEdition() && this.callbacks.estOutilOrbite())
            {
                e.stopPropagation();
                this.callbacks.onDebutEditionOrbite(astre);
                return;
            }

            if (this.callbacks.peutDragAstre())
            {
                e.stopPropagation();
                this.dragNode = {
                    astre,
                    type,
                    container: node,
                    startPointerX: e.globalX,
                    startPointerY: e.globalY,
                    startNodeX: node.x,
                    startNodeY: node.y,
                    moved: false
                };
            }
        });

        node.on('pointerup', (e: FederatedPointerEvent) =>
        {
            if (e.button !== 0)
                return;

            const dist = Math.hypot(e.globalX - downX, e.globalY - downY);
            if (this.pointerDownSurNoeud && dist <= 6)
            {
                this.pointerDownSurNoeud = false;
                e.stopPropagation();
                onClick();
            }
        });
    }

    private onStagePointerMove(e: FederatedPointerEvent): void
    {
        if (!this.dragNode)
            return;

        const dx = (e.globalX - this.dragNode.startPointerX) / this.echelle;
        const dy = (e.globalY - this.dragNode.startPointerY) / this.echelle;

        if (Math.abs(dx) > 4 || Math.abs(dy) > 4)
            this.dragNode.moved = true;

        this.dragNode.container.position.set(
            this.dragNode.startNodeX + dx,
            this.dragNode.startNodeY + dy
        );
    }

    private onStagePointerUp(): void
    {
        if (!this.dragNode)
            return;

        const { astre, type, container, startNodeX, startNodeY, moved } = this.dragNode;
        this.dragNode = null;

        if (!moved)
        {
            container.position.set(startNodeX, startNodeY);
            return;
        }

        const casesX = Math.round((container.x - startNodeX) / this.TAILLE_CASE);
        const casesY = Math.round((container.y - startNodeY) / this.TAILLE_CASE);

        if (casesX === 0 && casesY === 0)
        {
            container.position.set(startNodeX, startNodeY);
            return;
        }

        const newX = Math.max(1, astre.positionX + casesX);
        const newY = Math.max(1, astre.positionY + casesY);

        container.position.set(startNodeX, startNodeY);
        this.callbacks.onDeplacerAstre(astre, type, newX, newY);
    }

    private onTick(deltaMS: number): void
    {
        const dt = Math.min(deltaMS / 1000, 0.05);
        this.temps += dt;

        // 1. Camera smooth lerp
        if (this.cameraLerpActif)
        {
            const f = 1 - Math.exp(-10 * dt);
            this.panX += (this.targetPanX - this.panX) * f;
            this.panY += (this.targetPanY - this.panY) * f;
            this.echelle += (this.targetScale - this.echelle) * f;

            if (
                Math.abs(this.targetPanX - this.panX) < 0.5 &&
                Math.abs(this.targetPanY - this.panY) < 0.5 &&
                Math.abs(this.targetScale - this.echelle) < 0.002
            )
            {
                this.panX = this.targetPanX;
                this.panY = this.targetPanY;
                this.echelle = this.targetScale;
                this.cameraLerpActif = false;
            }

            this.appliquerTransformCamera();
            this.callbacks.onCameraChange(this.panX, this.panY, this.echelle);
        }

        const w = Math.max(this.app.screen.width, 1);
        const h = Math.max(this.app.screen.height, 1);

        // Visible world bounds for frustum culling (with generous 250px margin)
        const marge = 250 / this.echelle;
        const minWorldX = -this.panX / this.echelle - marge;
        const maxWorldX = (w - this.panX) / this.echelle + marge;
        const minWorldY = -this.panY / this.echelle - marge;
        const maxWorldY = (h - this.panY) / this.echelle + marge;

        // LOD for labels & grid
        const showLabels = this.echelle >= 0.6;
        this.routeLabelsContainer.visible = showLabels;
        this.gridGraphics.visible = this.echelle >= 0.3;

        // Keep sector labels readable when zoomed out
        const sectorLabelScale = Math.min(2.4, Math.max(1, 0.75 / this.echelle));
        for (const child of this.secteurLabelsContainer.children)
            child.scale.set(sectorLabelScale);

        for (const n of this.noeudsCullables)
        {
            const visible = n.worldX >= minWorldX && n.worldX <= maxWorldX && n.worldY >= minWorldY && n.worldY <= maxWorldY;
            n.node.visible = visible;
            if (n.label)
                n.label.visible = showLabels;
        }

        // 2. Parallax + twinkling stars & nebulae
        for (const n of this.nebuleusesFond)
        {
            n.g.x = n.baseX + this.panX * n.parallaxe + Math.sin(this.temps * 0.15 + n.phase) * 18;
            n.g.y = n.baseY + this.panY * n.parallaxe + Math.cos(this.temps * 0.12 + n.phase) * 14;
        }

        for (const s of this.etoilesFond)
        {
            const ox = ((s.baseX + this.panX * s.parallaxe) % w + w) % w;
            const oy = ((s.baseY + this.panY * s.parallaxe) % h + h) % h;
            s.sprite.position.set(ox, oy);
            s.sprite.alpha = s.baseAlpha + Math.sin(this.temps * s.vitesseScintillement + s.phase) * 0.25;
        }

        // Cometes / meteores rares
        for (const c of this.cometesFond)
        {
            if (!c.actif)
            {
                c.prochainDelai -= dt;
                if (c.prochainDelai <= 0)
                {
                    c.actif = true;
                    c.vie = 0;
                    c.x = Math.random() * w * 0.6;
                    c.y = Math.random() * h * 0.4;
                    c.vx = 420 + Math.random() * 200;
                    c.vy = 160 + Math.random() * 90;
                    c.g.visible = true;
                    c.g.position.set(c.x, c.y);
                }
            }
            else
            {
                c.vie += dt;
                c.x += c.vx * dt;
                c.y += c.vy * dt;
                c.g.position.set(c.x, c.y);
                c.g.alpha = Math.sin((c.vie / c.maxVie) * Math.PI);
                if (c.vie >= c.maxVie)
                {
                    c.actif = false;
                    c.g.visible = false;
                    c.prochainDelai = 8 + Math.random() * 14;
                }
            }
        }

        // 3. Pooled slipspace route pulses (zero Graphics.clear() per frame)
        for (let i = 0; i < this.routesActuelles.length; i++)
        {
            const r = this.routesActuelles[i];
            const t = (this.temps * 0.35 + i * 0.23) % 1;
            const px = r.x1 + (r.x2 - r.x1) * t;
            const py = r.y1 + (r.y2 - r.y1) * t;
            this.pulseSprites[i].position.set(px, py);
        }

        // 4. Culled & animated asteroid belts
        for (const c of this.ceinturesAnimees)
        {
            const maxR = Math.max(c.orbiteX, c.orbiteY) + 60;
            const visible =
                c.cx + maxR >= minWorldX &&
                c.cx - maxR <= maxWorldX &&
                c.cy + maxR >= minWorldY &&
                c.cy - maxR <= maxWorldY;

            c.orbitGroup.visible = visible;
            if (!visible)
                continue;

            for (const r of c.roches)
            {
                r.angle += r.vitesse * dt;
                r.sprite.x = Math.cos(r.angle) * c.orbiteX + r.rayonOffsetX;
                r.sprite.y = Math.sin(r.angle) * c.orbiteY + r.rayonOffsetY;
                r.sprite.rotation += r.vitesseRot * dt;
            }
        }

        // 5. Culled & animated nodes
        for (const n of this.noeudsAnimes)
        {
            if (!n.rootNode.visible)
                continue;

            if (n.type === 'asteroide')
            {
                n.target.rotation += n.vitesse * dt;
                if (n.rochesCluster)
                {
                    for (const rc of n.rochesCluster)
                    {
                        rc.sprite.rotation += rc.vitesseRot * dt;
                        rc.sprite.x = rc.baseX + Math.sin(this.temps * 1.1 + rc.phase) * rc.amp;
                        rc.sprite.y = rc.baseY + Math.cos(this.temps * 0.9 + rc.phase) * rc.amp;
                    }
                }
            }
            else if (n.type === 'halo' || n.type === 'station' || n.type === 'trou-noir')
            {
                n.target.rotation += n.vitesse * dt;
            }
            else if (n.type === 'etoile' || n.type === 'guerre')
            {
                const pulse = 1 + Math.sin(this.temps * n.vitesse + n.phase) * 0.12;
                n.target.scale.set(pulse);
            }
            else if (n.type === 'onde-guerre')
            {
                const t = (this.temps * n.vitesse + n.phase) % 1;
                n.target.scale.set(1 + t * 1.4);
                n.target.alpha = (1 - t) * 0.75;
            }
            else if (n.type === 'anneau')
            {
                n.target.rotation = -0.35 + Math.sin(this.temps * n.vitesse + n.phase) * 0.08;
            }
        }
    }

    private parseHexColor(couleur: string): number | null
    {
        if (!couleur || couleur === 'transparent')
            return null;
        const clean = couleur.replace('#', '').trim();
        const parsed = Number.parseInt(clean, 16);
        return Number.isNaN(parsed) ? null : parsed;
    }
}
