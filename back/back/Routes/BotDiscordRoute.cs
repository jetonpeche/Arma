using back.Enums;
using back.Extensions;
using back.Models;
using back.ModelsExport;
using LiteDB;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using System.Security.Cryptography;
using System.Text;

namespace back.Routes;

public static class BotDiscordRoute
{
     public static RouteGroupBuilder AjouterRouteBotDiscord(this RouteGroupBuilder builder)
     {
          builder.MapPost("voter/{discordId}", VoterParDiscordIdAsync)
               .WithDescription("Enregistrer un vote via le Discord ID de l'utilisateur")
               .AllowAnonymous()
               .RequireRateLimiting("public-anti-spam")
               .ProducesNotFound()
               .ProducesNoContent();

          builder.MapGet("verifier-acces/{discordId}", VerifierAccesAsync)
               .WithDescription("Vérifier si un utilisateur Discord a accès via son Discord ID")
               .AllowAnonymous()
               .RequireRateLimiting("public-anti-spam")
               .ProducesNoContent()
               .ProducesNotFound();

          builder.MapGet("personnages/{discordId}", ListerPersonnagesCompteAsync)
               .WithDescription("Lister les personnages vivants et morts d'un compte via son Discord ID")
               .AllowAnonymous()
               .RequireRateLimiting("public-anti-spam")
               .ProducesNotFound()
               .Produces<BotDiscordPersonnagesCompteReponse>();

          builder.MapGet("campagnes", ListerCampagnesAsync)
               .WithDescription("Lister les campagnes pour le bot Discord")
               .AllowAnonymous()
               .RequireRateLimiting("public-anti-spam")
               .Produces<BotDiscordCampagneReponse[]>();

          return builder;
     }

     static IResult? VerifierCleBot(HttpContext _httpContext, IConfiguration _config)
     {
          string? secret = _config["BotDiscord:HmacSecret"];
          if (string.IsNullOrWhiteSpace(secret))
               return Results.Problem("BotDiscord:HmacSecret n'est pas configuré sur le serveur.", statusCode: StatusCodes.Status500InternalServerError);

          if (!_httpContext.Request.Headers.TryGetValue("X-Bot-Timestamp", out var tsHeader)
              || !long.TryParse(tsHeader, out long timestamp))
        {
            return Results.Unauthorized();
        }

        long maintenant = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
          if (Math.Abs(maintenant - timestamp) > 30)
               return Results.Unauthorized();

          if (!_httpContext.Request.Headers.TryGetValue("X-Bot-Signature", out var sigHeader)
              || string.IsNullOrWhiteSpace(sigHeader))
            return Results.Unauthorized();

          byte[] sigRecue;
          try
          {
               sigRecue = Convert.FromHexString(sigHeader.ToString().Trim());
          }
          catch (FormatException)
          {
               return Results.Unauthorized();
          }

          string payload = $"{timestamp}.{_httpContext.Request.Method.ToUpperInvariant()}.{_httpContext.Request.Path.Value}";
          byte[] sigAttendue = HMACSHA256.HashData(
               Encoding.UTF8.GetBytes(secret),
               Encoding.UTF8.GetBytes(payload)
          );

          if (sigAttendue.Length != sigRecue.Length || !CryptographicOperations.FixedTimeEquals(sigAttendue, sigRecue))
               return Results.Unauthorized();

          // Anti-rejeu : refuse une signature déjà consommée dans la fenêtre temporelle
          var cache = _httpContext.RequestServices.GetService<IMemoryCache>();
          if (cache is not null)
          {
               string cacheKey = $"bot-hmac:{Convert.ToHexString(sigAttendue)}";
               if (cache.TryGetValue(cacheKey, out _))
                    return Results.Unauthorized();

               cache.Set(cacheKey, true, TimeSpan.FromSeconds(65));
          }

          return null;
     }

     static async Task<IResult> VerifierAccesAsync(
          HttpContext _httpContext,
          [FromServices] IConfiguration _config,
          [FromRoute] string discordId
     )
     {
          if (VerifierCleBot(_httpContext, _config) is { } erreurAuth)
               return erreurAuth;

          if (string.IsNullOrWhiteSpace(discordId))
               return Results.BadRequest("Discord ID requis.");

          using var db = new LiteDatabase(Constant.BDD_NOM);

          var compte = db.GetCollection<Personnage>()
               .Include(x => x.DroitGroupe)
               .Query()
               .Where(x => x.DiscordId == discordId)
               .FirstOrDefault();

          bool aAcces = compte?.DroitGroupe is not null;

          return aAcces ? Results.NoContent() : Results.NotFound();
     }

     static async Task<IResult> ListerPersonnagesCompteAsync(
          HttpContext _httpContext,
          [FromServices] IConfiguration _config,
          [FromRoute] string discordId
     )
     {
          if (VerifierCleBot(_httpContext, _config) is { } erreurAuth)
               return erreurAuth;

          if (string.IsNullOrWhiteSpace(discordId))
               return Results.BadRequest("Discord ID requis.");

          using var db = new LiteDatabase(Constant.BDD_NOM);

          var persoCol = db.GetCollection<Personnage>();
          var compte = persoCol.Query()
               .Where(x => x.DiscordId == discordId)
               .FirstOrDefault();

          if (compte is null)
               return Results.NotFound("Aucun compte lié à cet identifiant Discord.");

          int idCompte = compte.IdCompte is > 0 ? compte.IdCompte.Value : compte.Id;

          var vivants = persoCol
               .Include(x => x.Grade)
               .Include(x => x.Specialite)
               .Query()
               .Where(x => !x.EstMort && (x.Id == idCompte || x.IdCompte == idCompte))
               .ToList()
               .OrderBy(x => x.Id == idCompte ? 0 : 1)
               .ThenBy(x => x.Nom)
               .Select(x => new BotDiscordPersonnageItemReponse
               {
                    Nom = x.Nom,
                    Matricule = x.Matricule,
                    Grade = x.Grade?.NomRaccourci,
                    Specialite = x.Specialite?.Nom,
                    Etat = "Vivant",
                    DateMort = null,
                    EstPnj = x.EstPnj,
                    EstPrincipal = x.Id == idCompte,
                    NbOperation = x.NbOperation
               });

          var morts = db.GetCollection<PersonnageMort>().Query()
               .Where(x => x.IdCompte == idCompte)
               .ToList()
               .Select(x => new BotDiscordPersonnageItemReponse
               {
                    Nom = x.Nom,
                    Matricule = null,
                    Grade = x.NomGrade,
                    Specialite = x.NomSpecialite,
                    Etat = x.Statut == EStatutDisparition.MIA ? "MIA" : "KIA",
                    DateMort = x.DateMort,
                    EstPnj = false,
                    EstPrincipal = false,
                    NbOperation = x.NbOperation
               });

          var reponse = new BotDiscordPersonnagesCompteReponse
          {
               IdCompte = idCompte,
               NomDiscord = compte.NomDiscord,
               Personnages = [.. vivants, .. morts]
          };

          return Results.Extensions.Ok(reponse, BotDiscordReponseContext.Default);
     }

     static async Task<IResult> ListerCampagnesAsync(
          HttpContext _httpContext,
          [FromServices] IConfiguration _config
     )
     {
          if (VerifierCleBot(_httpContext, _config) is { } erreurAuth)
               return erreurAuth;

          using var db = new LiteDatabase(Constant.BDD_NOM);

          var rapportsParCampagne = db.GetCollection<HistoriqueCampagne>()
               .Include(x => x.Campagne)
               .FindAll()
               .Where(x => x.Campagne != null)
               .GroupBy(x => x.Campagne!.Id)
               .ToDictionary(g => g.Key, g => g.Count());

          var pertesParCampagne = db.GetCollection<PersonnageMort>()
               .Include(x => x.Campagne)
               .FindAll()
               .Where(x => x.Campagne != null)
               .GroupBy(x => x.Campagne!.Id)
               .ToDictionary(g => g.Key, g => g.Count());

          var campagnes = db.GetCollection<Campagne>().Query()
               .OrderByDescending(x => x.Id)
               .ToList()
               .Select(x => new BotDiscordCampagneReponse
               {
                    Id = x.Id,
                    Nom = x.Nom,
                    Resumer = x.Resumer,
                    IntervalDate = x.IntervalDate,
                    EstVerrouiller = x.EstVerrouiller,
                    NbRapports = rapportsParCampagne.GetValueOrDefault(x.Id),
                    NbPertes = pertesParCampagne.GetValueOrDefault(x.Id)
               })
               .ToArray();

          return Results.Extensions.Ok(campagnes, BotDiscordReponseContext.Default);
     }

     static async Task<IResult> VoterParDiscordIdAsync(
          HttpContext _httpContext,
          [FromServices] IConfiguration _config,
          [FromRoute] string discordId
     )
     {
          if (VerifierCleBot(_httpContext, _config) is { } erreurAuth)
               return erreurAuth;

          if (string.IsNullOrWhiteSpace(discordId))
               return Results.NotFound();

          using var db = new LiteDatabase(Constant.BDD_NOM);

          var persoCol = db.GetCollection<Personnage>();
          var perso = persoCol.Query()
               .Where(x => x.DiscordId == discordId)
               .FirstOrDefault();

          if (perso is null)
               return Results.NotFound();

          int idCompte = perso.IdCompte is > 0 ? perso.IdCompte.Value : perso.Id;
          var comptePrincipal = perso.Id == idCompte ? perso : (persoCol.FindById(idCompte) ?? perso);

          var config = VoteRoute.ObtenirConfig(db);
          int nbVotesRequis = config.NbVotesRequis > 0 ? config.NbVotesRequis : 10;

          comptePrincipal.NbVote += 1;
          if (comptePrincipal.NbVote >= nbVotesRequis)
          {
               int paliers = comptePrincipal.NbVote / nbVotesRequis;
               comptePrincipal.NbPointBoutique += paliers * config.NbPointsBoutiqueGagnes;
               comptePrincipal.NbVote %= nbVotesRequis;
          }

          persoCol.Update(comptePrincipal);

          db.GetCollection<VoteHistorique>().Insert(new VoteHistorique
          {
               IdCompte = idCompte,
               DateVote = DateTime.UtcNow
          });

          return Results.NoContent();
     }
}
