export type Campagne =
{
    id: number,
    nom: string,
    resumer: string | null,
    intervalDate: string | null,
    estVerrouiller: boolean
}

export type CampagneRequete = Omit<Campagne, "id" | "estVerrouiller">