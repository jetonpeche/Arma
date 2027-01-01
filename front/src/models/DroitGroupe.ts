export type DroitGroupe = 
{
    id: number,
    nom: string,
    estDefaut: boolean,
    peutModifierBanque: boolean,
    peutProposerLogistiqueMateriel: boolean,
    peutAcheterLogistiqueMateriel: boolean,
    peutAcheterVaisseau: boolean,
    peutModifierSaPhoto: boolean,
    peutModifierSonEtatService: boolean,
    peutModifierPointBoutique: boolean,
    peutAttribuerMedaille: boolean,
    peutGererCimetiere: boolean,
    peutVerrouillerCampagne: boolean,
    peutEditerCarte: boolean,
    peutGererFlotte: boolean,
    peutReinitialiserBoutique: boolean,
    peutVoirLogs: boolean,
    peutVoirComptes: boolean,
    peutConfigurerVotes: boolean,
    peutSupprimerCompte: boolean,
    listeDroit: Droit[]
}

export type Droit =
{
    routeGroupe: string,
    peutLire: boolean,
    peutEcrire: boolean,
    peutSupprimer: boolean
}

export type DroitGroupeRequete = Omit<DroitGroupe, "id">;