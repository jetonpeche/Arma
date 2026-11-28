using back.Extensions;
using back.Models;
using back.ModelsExport;
using LiteDB;

namespace back.Routes;

public static class LogRoute
{
    public static RouteGroupBuilder AjouterRouteLog(this RouteGroupBuilder builder)
    {
        builder.MapGet("derniere-entrer-perso-participer-ope", RecupererDerniereEntrerPersoParticiperOpeAsync)
            .WithDescription("Récuperer la dernière entrée des personnages impactés qui participer a une opération")
            .Produces<HistoriqueRapportOperationReponse>();

        builder.MapGet("lister", ListerAsync)
            .WithDescription("Lister les logs d'audit")
            .Produces<LogAuditReponse[]>();

            return builder;
    }

    static async Task<IResult> ListerAsync()
    {
        using var db = new LiteDatabase(Constant.BDD_NOM);

        var liste = db.GetCollection<LogAudit>().Query()
            .OrderByDescending(x => x.DateCreation)
            .Limit(500)
            .ToEnumerable()
            .Select(x => new LogAuditReponse
            {
                Id = x.Id,
                Date = x.DateCreation.ToLocalTime().ToString("dd/MM/yyyy HH:mm:ss"),
                Auteur = x.Auteur,
                Categorie = x.Categorie,
                Action = x.Action,
                Details = x.Details,
                Severite = x.Severite
            })
            .ToArray();

        return Results.Extensions.Ok(liste, LogAuditReponseContext.Default);
    }

    static async Task<IResult> RecupererDerniereEntrerPersoParticiperOpeAsync()
    {
        using var db = new LiteDatabase(Constant.BDD_NOM);

        var derniereEntrer = db.GetCollection<HistoriqueRapportOperation>().Query()
            .OrderByDescending(x => x.DateCreation)
            .Select(x => new HistoriqueRapportOperationReponse
            {
                Id = x.Id,
                NomAuteur = x.NomAuteur,
                ListePersonnage = x.ListePersonnage,
                DateString = x.DateCreation.ToString("dd/MM/yyyy")
            })
            .FirstOrDefault();

        return Results.Extensions.Ok(derniereEntrer, HistoriqueRapportOperationReponseContext.Default);
    }
}
