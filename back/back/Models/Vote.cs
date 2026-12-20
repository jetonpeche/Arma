using LiteDB;

namespace back.Models;

public sealed class VoteHistorique
{
    [BsonId]
    public int Id { get; set; }

    public int IdCompte { get; set; }

    public DateTime DateVote { get; set; }
}

public sealed class ConfigVote
{
    [BsonId]
    public int Id { get; set; } = 1;

    public int NbVotesRequis { get; set; } = 10;

    public int NbPointsBoutiqueGagnes { get; set; } = 1;
}
