export type LogAudit = {
    id: number;
    date: string;
    auteur: string;
    categorie: string;
    action: string;
    details: string;
    severite: 'Info' | 'Important' | 'Critique' | string;
};
