export type PeriodeVote = 'semaine' | 'mois' | 'annee';

export type VotePointGraphique = {
    label: string;
    valeur: number;
};

export type ConfigVote = {
    nbVotesRequis: number;
    nbPointsBoutiqueGagnes: number;
};

export type MesVotes = {
    nbVoteActuel: number;
    nbVotesRequis: number;
    nbPointsBoutiqueGagnes: number;
    totalVotesPeriode: number;
    totalVotesGlobal: number;
    periode: PeriodeVote;
    points: VotePointGraphique[];
};

export type VoteClassementItem = {
    idCompte: number;
    nom: string;
    nbVotes: number;
};

export type VotesGlobaux = {
    totalVotesPeriode: number;
    totalVotesGlobal: number;
    periode: PeriodeVote;
    points: VotePointGraphique[];
    classement: VoteClassementItem[];
};
