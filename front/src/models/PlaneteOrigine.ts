import { EAppartenancePlanete, EStatusPlanete, ETypePlanete } from "@enums/EStatusPlanete"

export type PlaneteOrigine =
{
    id: number,
    idSysteme: number,
    nom: string | null,
    description: string | null,
    nomFichier: string,
    estPlaneteOrigine: boolean,
    peutReparerVaisseau: boolean,
    listeIdVaisseauReparable: number[],
    statut: EStatusPlanete,
    type: ETypePlanete,
    appartenance: EAppartenancePlanete,
    densite: number,
    
    listeOrbite: Orbite[],
    
    positionX: number,
    positionY: number,

    /** Pour carte galactique */
    shadowStyle?: string
}

export type Orbite = 
{
    orbiteDecalageX: number | null,
    orbiteDecalageY: number | null,
    orbiteX: number | null,
    orbiteY: number | null,
    orbiteAngle: number | null,
    estCeintureAsteroide: boolean,
    densite: number
}

export type PlaneteConnecter = 
{
    idPlaneteA: number,
    idPlaneteB: number,
    distance: string | null
}

export type PlaneteOrigineLeger =
{
    id: number,
    nom: string
}

export type PlaneteOrigineRequete = 
{
    idSysteme: number,
    nom: string | null,
    description: string | null,
    statut: EStatusPlanete,
    estPlaneteOrigine: boolean,
    peutReparerVaisseau: boolean,
    listeIdVaisseauReparable: number[],
    type: number,
    appartenance: number,
    densite: number,

    positionX: number,
    positionY: number
}

export type PlaneteConnecterSupprimerRequete = Omit<PlaneteConnecter, "distance">;

export type PlaneteReparation =
{
    id: number,
    nom: string,
    idSysteme: number,
    nomSysteme: string,
    listeIdVaisseauReparable: number[]
}