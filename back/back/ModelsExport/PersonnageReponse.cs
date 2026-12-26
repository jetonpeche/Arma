using System.Text.Json.Serialization;

namespace back.ModelsExport;

public sealed class PersonnageReponse
{
     public required int Id { get; set; }
     public required string NomDiscord { get; set; }
     public required string Nom { get; set; }
     public required string Matricule { get; set; }
     public required string GroupeSanguin { get; set; }
     public string? EtatService { get; set; }
     public string? UrlPhotoIdentite { get; set; }
     public required int NbOperation { get; set; }
     public required int NbOperationGlobal { get; set; }
     public required int NbOperationGrade { get; set; }
     public required string[] ListeFormation { get; set; }
    public required int NbPointBoutique { get; set; }
    public required int NbOperationGradeBloquer { get; set; }
    public required bool EstFormateur { get; set; }
     public required bool EstFormateurSpecialite { get; set; }
     public required bool FormationFaite { get; set; }
     public required bool EstValider { get; set; }
     public required bool EstNavy { get; set; }
     public required bool EstPnj { get; set; }
     public int? IdCompte { get; set; }
     public string? NomCompte { get; set; }

     public string? DateDerniereParticipation { get; set; }
     public required string DateCreation { get; set; }
     public required string DateNaissance { get; set; }

     public GradeLegerReponse? Grade { get; set; }
    public PlaneteOrigineLegerReponse? PlaneteOrigine { get; set; }
    public SpecialiteLegerReponse? Specialite { get; set; }
    public MedaillePersonnageReponse[] ListeMedaille { get; set; } = [];
}

public sealed class MedaillePersonnageReponse
{
    public required int Id { get; set; }
    public required string Nom { get; set; }
    public required string UrlImage { get; set; }
}

[JsonSerializable(typeof(PersonnageReponse[]))]
[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
public partial class PersonnageReponseContext: JsonSerializerContext { }
