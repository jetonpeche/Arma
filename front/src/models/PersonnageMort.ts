import { EStatutDisparition } from "@enums/EStatutDisparition"

export type PersonnageMortRequete =
{
    id?: number,
    sansRemplacement?: boolean,
    nom?: string,
    matricule?: string,
    dateNaissance?: string,
    etatService?: string | null,
    groupeSanguin?: string,
    estFormateur?: boolean,
    estFormateurSpecialite?: boolean,
    formationFaite?: boolean,
    idSpecialite?: number,
    idPlaneteOrigine?: number,
    dateMort: string,
    elogeFunebre: string | null,
    idCampagne: number,
    statut: EStatutDisparition,
    idCompte?: number | null
}

export type PersonnageMort2Requete = 
{
    nom: string,
    dateNaissance: string,
    dateMort: string,
    elogeFunebre: string | null,
    nbOperation: number,
    idSpecialite: number,
    idGrade: number,
    idCampagne: number,
    statut: EStatutDisparition,
    idCompte?: number | null
}

export type PersonnageMortModifierRequete = Omit<PersonnageMort2Requete, "idSpecialite" | "idGrade">;

export type PersonnageMort =
{
    id: number,
    nom: string,
    dateNaissance: string,
    dateMort: string,
    nbOperation: number,
    nomGrade: string | null,
    nomSpecialite: string | null,
    elogeFunebre: string | null,
    idCampagne: number | null,
    nomCampagne: string | null,
    statut: EStatutDisparition,
    idCompte: number | null
}