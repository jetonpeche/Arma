import { GradeLeger } from "./Grade"
import { PlaneteOrigine } from "./PlaneteOrigine"
import { SpecialiteLeger } from "./Specialite"

export type Personnage =
{
    id: number,
    nom: string,
    nomDiscord: string,
    matricule: string,
    dateNaissance: string,
    etatService: string | null,
    groupeSanguin: string,
    urlPhotoIdentite: string,
    nbOperation: number,
    nbOperationGlobal: number,
    nbOperationGrade: number,
    listeFormation: string[],
    estFormateur: boolean,
    estFormateurSpecialite: boolean,
    formationFaite: boolean,
    grade: GradeLeger,
    nbOperationGradeBloquer: number,
    nbPointBoutique: number,
    specialite: SpecialiteLeger | null,
    planeteOrigine: PlaneteOrigine | null,
    dateDerniereParticipation: Date | null,
    dateCreation: Date,
    estValider: boolean,
    estNavy: boolean,
    estPnj: boolean,
    idCompte: number | null,
    nomCompte: string | null,
    listeMedaille: { id: number, nom: string, urlImage: string }[]
}

export type PersonnageLeger =
{
    id: number,
    nom: string
}

export type PersonnageRequete =
{
    nom: string,
    login: string | null,
    mdp: string | null,
    nomDiscord: string,
    matricule: string,
    groupeSanguin: string,
    etatService: string | null,
    formationFaite: boolean,
    estPnj: boolean,
    idCompte: number | null,
    idGrade: number,
    idPlaneteOrigine: number,
    idSpecialite: number | null
}

export type PersonnageModifierRequete =
{
    nom: string,
    nomDiscord: string,
    matricule: string,
    groupeSanguin: string,
    etatService: string | null,
    nbOperation: number,
    nbOperationGradeBloquer: number,
    listeFormation: string[],
    estFormateur: boolean,
    estFormateurSpecialite: boolean,
    formationFaite: boolean,
    estPnj: boolean,
    idCompte: number | null,
    idGrade: number,
    idPlaneteOrigine: number,
    idSpecialite: number | null
}

export type MonPersonnageRequete =
{
    nom: string,
    matricule: string,
    groupeSanguin: string,
    dateNaissance: string,
    etatService: string | null,
    idPlaneteOrigine: number,
    idSpecialite: number
}