using System.Text.Json.Serialization;

namespace back.ModelsExport;

public sealed class BotDiscordPersonnageItemReponse
{
    public required string Nom { get; set; }
    public string? Matricule { get; set; }
    public string? Grade { get; set; }
    public string? GradeRaccourci { get; set; }
    public string? Specialite { get; set; }
    public required string Etat { get; set; }
    public string? DateMort { get; set; }
    public required bool EstPnj { get; set; }
    public required bool EstPrincipal { get; set; }
    public required int NbOperation { get; set; }
}

public sealed class BotDiscordPersonnagesCompteReponse
{
    public required int IdCompte { get; set; }
    public required string NomDiscord { get; set; }
    public required BotDiscordPersonnageItemReponse[] Personnages { get; set; }
}

public sealed class BotDiscordCampagneReponse
{
    public required int Id { get; set; }
    public required string Nom { get; set; }
    public string? Resumer { get; set; }
    public string? IntervalDate { get; set; }
    public required bool EstVerrouiller { get; set; }
    public required int NbRapports { get; set; }
    public required int NbPertes { get; set; }
}

[JsonSerializable(typeof(BotDiscordPersonnagesCompteReponse))]
[JsonSerializable(typeof(BotDiscordCampagneReponse[]))]
[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
public partial class BotDiscordReponseContext : JsonSerializerContext { }
