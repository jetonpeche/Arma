using back.Extensions;
using back.Models;

namespace back.ModelsImport;

public sealed class DroitGroupeRequete
{
     public required string Nom { get; set; }

     public required bool EstDefaut { get; set; }
     public required bool PeutAcheterVaisseau { get; set; }
     public required bool PeutModifierBanque { get; set; }
     public required bool PeutAcheterLogistiqueMateriel { get; set; }
     public required bool PeutProposerLogistiqueMateriel { get; set; }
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
     public required Droit[] ListeDroit { get; set; }

     public DroitGroupe VersModele(int id = 0) => new()
     {
          Id = id,
          Nom = Nom.XSS(),
          EstDefaut = EstDefaut,
          PeutModifierBanque = PeutModifierBanque,
          PeutAcheterLogistiqueMateriel = PeutAcheterLogistiqueMateriel,
          PeutProposerLogistiqueMateriel = PeutProposerLogistiqueMateriel,
          PeutAcheterVaisseau = PeutAcheterVaisseau,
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
          ListeDroit = [.. ListeDroit]
     };
}
