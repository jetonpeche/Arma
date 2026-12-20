using System.Globalization;
using back.Extensions;
using back.Models;
using back.ModelsExport;
using back.ModelsImport;
using LiteDB;
using Microsoft.AspNetCore.Mvc;

namespace back.Routes;

public static class VoteRoute
{
    public static RouteGroupBuilder AjouterRouteVote(this RouteGroupBuilder builder)
    {
        builder.MapGet("mes-votes", (Delegate)MesVotesAsync)
            .WithDescription("Récupérer ses votes et statistiques par période")
            .Produces<MesVotesReponse>();

        builder.MapGet("global", (Delegate)VotesGlobauxAsync)
            .WithDescription("Récupérer les votes de toute la communauté par période")
            .Produces<VotesGlobauxReponse>();

        builder.MapGet("config", (Delegate)RecupererConfigAsync)
            .WithDescription("Récupérer la configuration des paliers de vote")
            .Produces<ConfigVoteReponse>();

        builder.MapPut("config", (Delegate)ModifierConfigAsync)
            .WithDescription("Modifier la configuration des paliers de vote")
            .ProducesBadRequest()
            .ProducesNoContent();

        return builder;
    }

    public static ConfigVote ObtenirConfig(LiteDatabase db)
    {
        var col = db.GetCollection<ConfigVote>();
        var config = col.FindById(1);
        if (config is not null)
            return config;

        config = new ConfigVote { Id = 1, NbVotesRequis = 10, NbPointsBoutiqueGagnes = 1 };
        col.Insert(config);
        return config;
    }

    static string NormaliserPeriode(string? periode) => periode?.Trim().ToLowerInvariant() switch
    {
        "semaine" => "semaine",
        "annee" or "année" => "annee",
        _ => "mois"
    };

    static VotePointGraphiqueReponse[] ConstruirePoints(IEnumerable<VoteHistorique> votes, string periode)
    {
        var now = DateTime.UtcNow.Date;
        var fr = CultureInfo.GetCultureInfo("fr-FR");

        if (periode == "semaine")
        {
            var debut = now.AddDays(-6);
            var comptes = votes
                .Where(v => v.DateVote.Date >= debut && v.DateVote.Date <= now)
                .GroupBy(v => v.DateVote.Date)
                .ToDictionary(g => g.Key, g => g.Count());

            return Enumerable.Range(0, 7)
                .Select(i =>
                {
                    var d = debut.AddDays(i);
                    return new VotePointGraphiqueReponse
                    {
                        Label = d.ToString("ddd dd/MM", fr),
                        Valeur = comptes.GetValueOrDefault(d)
                    };
                })
                .ToArray();
        }

        if (periode == "annee")
        {
            var debut = new DateTime(now.Year, now.Month, 1).AddMonths(-11);
            var comptes = votes
                .Where(v => v.DateVote.Date >= debut)
                .GroupBy(v => (v.DateVote.Year, v.DateVote.Month))
                .ToDictionary(g => g.Key, g => g.Count());

            return Enumerable.Range(0, 12)
                .Select(i =>
                {
                    var d = debut.AddMonths(i);
                    return new VotePointGraphiqueReponse
                    {
                        Label = d.ToString("MMM yy", fr),
                        Valeur = comptes.GetValueOrDefault((d.Year, d.Month))
                    };
                })
                .ToArray();
        }

        // Par défaut : mois (30 derniers jours)
        {
            var debut = now.AddDays(-29);
            var comptes = votes
                .Where(v => v.DateVote.Date >= debut && v.DateVote.Date <= now)
                .GroupBy(v => v.DateVote.Date)
                .ToDictionary(g => g.Key, g => g.Count());

            return Enumerable.Range(0, 30)
                .Select(i =>
                {
                    var d = debut.AddDays(i);
                    return new VotePointGraphiqueReponse
                    {
                        Label = d.ToString("dd/MM", fr),
                        Valeur = comptes.GetValueOrDefault(d)
                    };
                })
                .ToArray();
        }
    }

    static async Task<IResult> MesVotesAsync(
        HttpContext _httpContext,
        [FromQuery(Name = "periode")] string? periode = "mois"
    )
    {
        string periodeNorm = NormaliserPeriode(periode);
        int idConnecte = _httpContext.RecupererIdPersonnage();

        using var db = new LiteDatabase(Constant.BDD_NOM);
        var persoCol = db.GetCollection<Personnage>();
        var perso = persoCol.FindById(idConnecte);
        if (perso is null)
            return Results.NotFound("Le personnage n'existe pas");

        int idCompte = perso.IdCompte is > 0 ? perso.IdCompte.Value : perso.Id;
        var comptePrincipal = perso.Id == idCompte ? perso : (persoCol.FindById(idCompte) ?? perso);

        var config = ObtenirConfig(db);
        var mesVotes = db.GetCollection<VoteHistorique>().Query()
            .Where(x => x.IdCompte == idCompte)
            .ToList();

        var points = ConstruirePoints(mesVotes, periodeNorm);

        var reponse = new MesVotesReponse
        {
            NbVoteActuel = comptePrincipal.NbVote,
            NbVotesRequis = config.NbVotesRequis,
            NbPointsBoutiqueGagnes = config.NbPointsBoutiqueGagnes,
            TotalVotesPeriode = points.Sum(p => p.Valeur),
            TotalVotesGlobal = mesVotes.Count,
            Periode = periodeNorm,
            Points = points
        };

        return Results.Extensions.Ok(reponse, VoteReponseContext.Default);
    }

    static async Task<IResult> VotesGlobauxAsync(
        [FromQuery(Name = "periode")] string? periode = "mois"
    )
    {
        string periodeNorm = NormaliserPeriode(periode);

        using var db = new LiteDatabase(Constant.BDD_NOM);
        var tousVotes = db.GetCollection<VoteHistorique>().FindAll().ToList();
        var points = ConstruirePoints(tousVotes, periodeNorm);

        var now = DateTime.UtcNow.Date;
        DateTime dateDebut = periodeNorm switch
        {
            "semaine" => now.AddDays(-6),
            "annee" => new DateTime(now.Year, now.Month, 1).AddMonths(-11),
            _ => now.AddDays(-29)
        };

        var nomsParCompte = db.GetCollection<Personnage>().FindAll()
            .ToDictionary(
                x => x.Id,
                x => !string.IsNullOrWhiteSpace(x.NomDiscord) ? x.NomDiscord : x.Nom
            );

        var classement = tousVotes
            .Where(v => v.DateVote.Date >= dateDebut)
            .GroupBy(v => v.IdCompte)
            .Select(g => new VoteClassementItemReponse
            {
                IdCompte = g.Key,
                Nom = nomsParCompte.TryGetValue(g.Key, out var nom) ? nom : $"Compte #{g.Key}",
                NbVotes = g.Count()
            })
            .OrderByDescending(x => x.NbVotes)
            .ThenBy(x => x.Nom)
            .Take(20)
            .ToArray();

        var reponse = new VotesGlobauxReponse
        {
            TotalVotesPeriode = points.Sum(p => p.Valeur),
            TotalVotesGlobal = tousVotes.Count,
            Periode = periodeNorm,
            Points = points,
            Classement = classement
        };

        return Results.Extensions.Ok(reponse, VoteReponseContext.Default);
    }

    static async Task<IResult> RecupererConfigAsync()
    {
        using var db = new LiteDatabase(Constant.BDD_NOM);
        var config = ObtenirConfig(db);

        var reponse = new ConfigVoteReponse
        {
            NbVotesRequis = config.NbVotesRequis,
            NbPointsBoutiqueGagnes = config.NbPointsBoutiqueGagnes
        };

        return Results.Extensions.Ok(reponse, VoteReponseContext.Default);
    }

    static async Task<IResult> ModifierConfigAsync(
        HttpContext _httpContext,
        [FromBody] ConfigVoteRequete _requete
    )
    {
        if (_requete.NbVotesRequis <= 0)
            return Results.BadRequest("Le nombre de votes requis doit être supérieur à 0.");

        if (_requete.NbPointsBoutiqueGagnes < 0)
            return Results.BadRequest("Le nombre de crédits boutique ne peut pas être négatif.");

        using var db = new LiteDatabase(Constant.BDD_NOM);
        var config = ObtenirConfig(db);
        config.NbVotesRequis = _requete.NbVotesRequis;
        config.NbPointsBoutiqueGagnes = _requete.NbPointsBoutiqueGagnes;
        db.GetCollection<ConfigVote>().Update(config);

        back.Services.LogAuditService.Enregistrer(
            db,
            _httpContext,
            "Votes",
            "Modification configuration votes",
            $"Nouveau palier : {config.NbVotesRequis} vote(s) = {config.NbPointsBoutiqueGagnes} crédit(s) boutique.",
            "Important"
        );

        return Results.NoContent();
    }
}
