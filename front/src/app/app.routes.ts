import { Routes } from '@angular/router';
import { connecterGuard } from './guards/connecter-guard';

export const routes: Routes = [
    {
        path: "",
        loadComponent: () => import("./pages/accueil/accueil").then(x => x.Accueil),
        title: "Accueil"
    },
    {
        path: "connexion",
        loadComponent: () => import("./pages/connexion/connexion").then(x => x.ConnexionPage),
        title: "Connexion"
    },
    { 
        path: "personnage",
        loadComponent: () => import("./pages/personnage/personnagePage").then(x => x.PersonnagePage),
        title: "Personnage",
        canActivate: [connecterGuard]
    },
    { 
        path: "orbat",
        loadComponent: () => import("./pages/orbat/orbat").then(x => x.OrbatPage),
        title: "Orbat",
        canActivate: [connecterGuard]
    },
    { 
        path: "formation",
        loadComponent: () => import("./pages/formation/formation").then(x => x.FormationPage),
        title: "Formation",
        canActivate: [connecterGuard]
    },
    { 
        path: "cimetiere",
        loadComponent: () => import("./pages/cimetiere/cimetiere").then(x => x.Cimetiere),
        title: "Cimetière",
        canActivate: [connecterGuard]
    },
    { 
        path: "flotte",
        loadComponent: () => import("./pages/flotte/flotte").then(x => x.Flotte),
        title: "Flotte de combat",
        canActivate: [connecterGuard]
    },
    { 
        path: "aeronef",
        loadComponent: () => import("./pages/aeronef/aeronef").then(x => x.AeronefPage),
        title: "Aeronefs spaciaux",
        canActivate: [connecterGuard]
    },
    { 
        path: "gestion-grade",
        loadComponent: () => import("./pages/gestion-grade/gestion-grade-page").then(x => x.GestionGradePage),
        title: "Gestion grade",
        canActivate: [connecterGuard]
    },
    { 
        path: "discipline",
        loadComponent: () => import("./pages/discipline/discipline").then(x => x.Discipline),
        title: "Code de Justice Militaire"
    },
    { 
        path: "specialite",
        loadComponent: () => import("./pages/specialite/specialite").then(x => x.SpecialitePage),
        title: "Specialité"
    },
    { 
        path: "grade",
        loadComponent: () => import("./pages/grade/grade").then(x => x.GradePage),
        title: "Grade"
    },
    { 
        path: "planete-origine",
        loadComponent: () => import("./pages/planete-origine/planete-origine").then(x => x.PlaneteOriginePage),
        title: "Planète d'origine"
    },
    { 
        path: "carte-galactique",
        loadComponent: () => import("./pages/carte-galactique/carte-galactique").then(x => x.CarteGalactique),
        title: "Carte galactique",
        canActivate: [connecterGuard]
    },
    { 
        path: "boutique",
        loadComponent: () => import("./pages/boutique/boutique").then(x => x.BoutiquePage),
        title: "Boutique",
        canActivate: [connecterGuard]
    },
    { 
        path: "gestion-boutique",
        loadComponent: () => import("./pages/gestion-boutique/gestion-boutique").then(x => x.GestionBoutiquePage),
        title: "Gestion de la boutique",
        canActivate: [connecterGuard]
    },
    { 
        path: "droit-groupe",
        loadComponent: () => import("./pages/gestion-droit/gestion-droit").then(x => x.GestionDroitPage),
        title: "Gestion des groupes droits",
        canActivate: [connecterGuard]
    },
    { 
        path: "logs",
        loadComponent: () => import("./pages/logs/logs").then(x => x.LogsPage),
        title: "Journaux d'audit",
        canActivate: [connecterGuard]
    },
    { 
        path: "logistique",
        loadComponent: () => import("./pages/logistique/logistique").then(x => x.LogistiquePage),
        title: "Logistique",
        canActivate: [connecterGuard]
    },
    { 
        path: "materiel",
        loadComponent: () => import("./pages/materiel/materiel").then(x => x.MaterielPage),
        title: "Matériel",
        canActivate: [connecterGuard]
    },
    { 
        path: "vaisseau",
        loadComponent: () => import("./pages/vaisseau/vaisseau").then(x => x.VaisseauPage),
        title: "Vaisseau",
        canActivate: [connecterGuard]
    },
    {
        path: "medaille",
        loadComponent: () => import("./pages/medaille/medaillePage").then(x => x.MedaillePage),
        title: "Médaille",
        canActivate: [connecterGuard]
    },
    {
        path: "proposition-achat",
        loadComponent: () => import("./pages/proposition-achat/proposition-achat").then(x => x.PropositionAchatPage),
        title: "Proposition d'achat",
        canActivate: [connecterGuard]
    },
    {
        path: "historique-campagne",
        loadComponent: () => import("./pages/historique-campagne/historique-campagne").then(x => x.HistoriqueCampagnePage),
        title: "Historique de campagne"
    },
    {
        path: "votes",
        loadComponent: () => import("./pages/votes/votes").then(x => x.VotesPage),
        title: "Votes & Récompenses",
        canActivate: [connecterGuard]
    }
];
