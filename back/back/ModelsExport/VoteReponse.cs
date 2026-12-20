using System.Text.Json.Serialization;

namespace back.ModelsExport;

public sealed class VotePointGraphiqueReponse
{
    public required string Label { get; set; }
    public required int Valeur { get; set; }
}

public sealed class ConfigVoteReponse
{
    public required int NbVotesRequis { get; set; }
    public required int NbPointsBoutiqueGagnes { get; set; }
}

public sealed class MesVotesReponse
{
    public required int NbVoteActuel { get; set; }
    public required int NbVotesRequis { get; set; }
    public required int NbPointsBoutiqueGagnes { get; set; }
    public required int TotalVotesPeriode { get; set; }
    public required int TotalVotesGlobal { get; set; }
    public required string Periode { get; set; }
    public required VotePointGraphiqueReponse[] Points { get; set; }
}

public sealed class VoteClassementItemReponse
{
    public required int IdCompte { get; set; }
    public required string Nom { get; set; }
    public required int NbVotes { get; set; }
}

public sealed class VotesGlobauxReponse
{
    public required int TotalVotesPeriode { get; set; }
    public required int TotalVotesGlobal { get; set; }
    public required string Periode { get; set; }
    public required VotePointGraphiqueReponse[] Points { get; set; }
    public required VoteClassementItemReponse[] Classement { get; set; }
}

[JsonSerializable(typeof(ConfigVoteReponse))]
[JsonSerializable(typeof(MesVotesReponse))]
[JsonSerializable(typeof(VotesGlobauxReponse))]
[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
public partial class VoteReponseContext : JsonSerializerContext { }
