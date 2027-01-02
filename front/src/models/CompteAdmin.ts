import { Boutique } from "./Boutique";
import { Personnage } from "./Personnage";
import { PersonnageMort } from "./PersonnageMort";

export type CompteAdmin =
{
    id: number;
    login: string | null;
    nomDiscord: string;
    nomPrincipal: string;
    discordLie: boolean;
    nomDroitGroupe: string | null;
    nbPointBoutique: number;
    personnagesVivants: Personnage[];
    personnagesMorts: PersonnageMort[];
    objetsAchetes: Boutique[];
};

export type CompteLeger =
{
    id: number;
    nom: string;
    nomDiscord: string;
    estMort: boolean;
};
