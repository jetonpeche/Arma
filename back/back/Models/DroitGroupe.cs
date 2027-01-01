using LiteDB;

namespace back.Models;

/// <summary>
///  Parametrer les droits des comptes sur l'application
/// </summary>
public sealed class DroitGroupe
{
     [BsonId]
     public int Id { get; set; }

     public string Nom { get; set; } = null!;
     public bool EstDefaut { get; set; }

     public bool PeutAcheterVaisseau { get; set; }
     public bool PeutModifierBanque { get; set; }
     public bool PeutAcheterLogistiqueMateriel { get; set; }
     public bool PeutProposerLogistiqueMateriel { get; set; }
     public bool PeutModifierSaPhoto { get; set; }
     public bool PeutModifierSonEtatService { get; set; }
     public bool PeutModifierPointBoutique { get; set; }
     public bool PeutAttribuerMedaille { get; set; }
     public bool PeutGererCimetiere { get; set; }
     public bool PeutVerrouillerCampagne { get; set; }
     public bool PeutEditerCarte { get; set; }
     public bool PeutGererFlotte { get; set; }
     public bool PeutReinitialiserBoutique { get; set; }
     public bool PeutVoirLogs { get; set; }
     public bool PeutVoirComptes { get; set; }
     public bool PeutConfigurerVotes { get; set; }
     public bool PeutSupprimerCompte { get; set; }

     /// <summary>
     /// Droit pour chaque Route du groupe de route
     /// </summary>
     public List<Droit> ListeDroit { get; set; } = [];

     public back.ModelsExport.DroitGroupeReponse VersReponse(bool trierRoutes = false) => new()
     {
          Id = Id,
          Nom = Nom,
          EstDefaut = EstDefaut,
          PeutModifierBanque = PeutModifierBanque,
          PeutAcheterVaisseau = PeutAcheterVaisseau,
          PeutAcheterLogistiqueMateriel = PeutAcheterLogistiqueMateriel,
          PeutProposerLogistiqueMateriel = PeutProposerLogistiqueMateriel,
          PeutModifierSaPhoto = PeutModifierSaPhoto,
          PeutModifierSonEtatService = PeutModifierSonEtatService,
          PeutModifierPointBoutique = PeutModifierPointBoutique,
          PeutAttribuerMedaille = PeutAttribuerMedaille,
          PeutGererCimetiere = PeutGererCimetiere,
          PeutVerrouillerCampagne = PeutVerrouillerCampagne,
          PeutEditerCarte = PeutEditerCarte,
          PeutGererFlotte = PeutGererFlotte,
          PeutReinitialiserBoutique = PeutReinitialiserBoutique,
          PeutVoirLogs = PeutVoirLogs,
          PeutVoirComptes = PeutVoirComptes,
          PeutConfigurerVotes = PeutConfigurerVotes,
          PeutSupprimerCompte = PeutSupprimerCompte,
          ListeDroit = trierRoutes ? [.. ListeDroit.OrderBy(y => y.RouteGroupe)] : [.. ListeDroit]
     };
}

public sealed class Droit
{
     public string RouteGroupe { get; set; } = null!;
     public bool PeutLire { get; set; }
     public bool PeutEcrire { get; set; }
     public bool PeutSupprimer { get; set; }
}
