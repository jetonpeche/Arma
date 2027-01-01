using System.Text.Json.Serialization;
using back.Models;

namespace back.ModelsExport;

public sealed class DroitGroupeReponse
{
     public required int Id { get; set; }

    public required string Nom { get; set; }
    
     public required bool EstDefaut { get; set; }
     public required bool PeutAcheterVaisseau { get; set; }
     public required bool PeutModifierBanque { get; set; }
     public required bool PeutAcheterLogistiqueMateriel { get; set; }
     public required bool PeutProposerLogistiqueMateriel { get; set; }
     public required bool PeutModifierSaPhoto { get; set; }
     public required bool PeutModifierSonEtatService { get; set; }
     public required bool PeutModifierPointBoutique { get; set; }
     public required bool PeutAttribuerMedaille { get; set; }
     public required bool PeutGererCimetiere { get; set; }
     public required bool PeutVerrouillerCampagne { get; set; }
     public required bool PeutEditerCarte { get; set; }
     public required bool PeutGererFlotte { get; set; }
     public required bool PeutReinitialiserBoutique { get; set; }
     public required bool PeutVoirLogs { get; set; }
     public required bool PeutVoirComptes { get; set; }
     public required bool PeutConfigurerVotes { get; set; }
     public required bool PeutSupprimerCompte { get; set; }
     public required Droit[] ListeDroit { get; set; }
}

[JsonSerializable(typeof(DroitGroupeReponse[]))]
[JsonSerializable(typeof(DroitGroupeReponse))]
[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
public partial class DroitProgrammerReponseContext : JsonSerializerContext { }