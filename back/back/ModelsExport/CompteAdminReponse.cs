using System.Text.Json.Serialization;

namespace back.ModelsExport;

public sealed class CompteAdminReponse
{
    public required int Id { get; set; }
    public string? Login { get; set; }
    public required string NomDiscord { get; set; }
    public required string NomPrincipal { get; set; }
    public required bool DiscordLie { get; set; }
    public string? NomDroitGroupe { get; set; }
    public required int NbPointBoutique { get; set; }
    public required PersonnageReponse[] PersonnagesVivants { get; set; }
    public required PersonnageMortReponse[] PersonnagesMorts { get; set; }
    public required BoutiqueReponse[] ObjetsAchetes { get; set; }
}

public sealed class CompteLegerReponse
{
    public required int Id { get; set; }
    public required string Nom { get; set; }
    public required string NomDiscord { get; set; }
    public required bool EstMort { get; set; }
}

[JsonSerializable(typeof(CompteAdminReponse[]))]
[JsonSerializable(typeof(CompteLegerReponse[]))]
[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
public partial class CompteAdminReponseContext : JsonSerializerContext { }
