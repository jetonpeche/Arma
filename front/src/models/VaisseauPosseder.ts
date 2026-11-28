export type VaisseauPosseder =
{
    id: number,
    idVaisseau: number,
    nomVaisseau: string,
    nomCommandant: string | null,
    nomVaisseauAlias: string | null,
    information: string | null,
    idPlaneteReparation: number | null,
    nomPlaneteReparation: string | null,
    idSystemeReparation: number | null,
    nomSystemeReparation: string | null,
    equipage: VaisseauPossederEquipage,
    listeArmement: VaisseauPossederArmement[],
    listeStockage: VaisseauPossederStockage[],
    listeAeronef: VaisseauPossederAeronef[]
}

export type VaisseauPossederEquipage = 
{
    nbPlacePassagerMax: number,
    nbPlaceMarinesMax: number,
    nbPlaceMarines: number,
    nbPlacePassager: number,
    idPlaneteReparation?: number | null
}

export type VaisseauPossederAeronef =
{
    id: string,
    nom: string,
    description: string | null,
    nombreMax: number,
    nombreDisponible: number,
    nombreSortie: number,
    nombreDetruit: number
}

export type VaisseauPossederArmement = 
{
    id: string,
    nom: string,
    information: string | null,
    nombreMax: number,
    nombreDisponible: number,
    nombreDetruit: number,
    nombreUtiliser: number,
    nbTourReload: number,
    nbNombreReloadParNbTour: number,
    munitionInfini: boolean,
    estUsageUnique: boolean
}

export type VaisseauPossederArmementRequete =
{
    idArmement: string,
    nombreDisponible: number,
    nombreDetruit: number,
    nombreUtiliser: number
}

export type VaisseauPossederAeronefRequete =
{
    idAeronef: number,
    nombreDisponible: number,
    nombreDetruit: number,
    nombreSortie: number
}

export type VaisseauPossederStockage = 
{
    id: number,
    nom: string,
    nomTypeStockage: string,
    taille: number,
    occuper: number,
    disponible: number
}

export type VaisseauPossederStockageCompatible = 
{
    id: number,
    nomVaisseau: string,
    nomVaisseauAlias: string,
    listeStockage: VaisseauPossederStockage[]
}

export type VaisseauPossederContenuStockage2 = 
{
    idStockageVaisseauPosseder: number,
    nomVaisseau: string,
    nomLogistique: string,
    nomStockage: string,
    quantite: number
}

export type VaisseauPossederContenuStockage =
{
    id: number,
    nom: string,
    quantite: number
}

export type VaisseauPossederRequete =
{
    nomVaisseauAlias: string | null,
    nomCommandant: string | null,
    information: string | null,
    nbPlaceMarines: number,
    nbPlacePassager: number,
    idPlaneteReparation?: number | null
}