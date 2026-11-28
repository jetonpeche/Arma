using back.Extensions;
using back.Models;
using LiteDB;

namespace back.Services;

public static class LogAuditService
{
    public static void Enregistrer(
        LiteDatabase _db,
        HttpContext? _httpContext,
        string _categorie,
        string _action,
        string _details,
        string _severite = "Info",
        string? _auteur = null)
    {
        string auteur = _auteur ?? "Système";

        if (_auteur is null && _httpContext is not null)
        {
            int idPerso = _httpContext.RecupererIdPersonnage();
            if (idPerso > 0)
            {
                auteur = _db.GetCollection<Personnage>().Query()
                    .Where(x => x.Id == idPerso)
                    .Select(x => x.Nom)
                    .FirstOrDefault() ?? $"Opérateur #{idPerso}";
            }
        }

        _db.GetCollection<LogAudit>().Insert(new LogAudit
        {
            DateCreation = DateTime.UtcNow,
            Auteur = auteur,
            Categorie = _categorie,
            Action = _action,
            Details = _details,
            Severite = _severite
        });
    }

    public static void Enregistrer(
        HttpContext? _httpContext,
        string _categorie,
        string _action,
        string _details,
        string _severite = "Info",
        string? _auteur = null)
    {
        using var db = new LiteDatabase(Constant.BDD_NOM);
        Enregistrer(db, _httpContext, _categorie, _action, _details, _severite, _auteur);
    }
}
