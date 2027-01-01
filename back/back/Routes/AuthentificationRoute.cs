using System.Net.Http.Headers;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text.Json.Nodes;
using back.Extensions;
using back.Models;
using back.ModelsExport;
using back.ModelsImport;
using LiteDB;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using Services.Jwts;
using Services.Mdp;

namespace back.Routes;

public static class AuthentificationRoute
{
     public static RouteGroupBuilder AjouterRouteAuthentification(this RouteGroupBuilder builder)
     {
          builder.MapPost("connexion", ConnexionAsync)
               .WithDescription("Connexion au compte du personnage")
               .AllowAnonymous()
               .RequireRateLimiting("auth-anti-spam")
               .ProducesBadRequest()
               .ProducesNotFound()
               .Produces<ConnexionReponse>();

          builder.MapPost("inscription", InscriptionAsync)
               .ProducesBadRequest()
               .ProducesNoContent()
               .AllowAnonymous()
               .RequireRateLimiting("auth-anti-spam");

          builder.MapGet("discord-url", DiscordUrlAsync)
               .WithDescription("Récupérer l'URL d'authentification Discord OAuth2")
               .AllowAnonymous()
               .RequireRateLimiting("public-anti-spam");

          builder.MapPost("discord-connexion", DiscordConnexionAsync)
               .WithDescription("Connexion via Discord OAuth2")
               .AllowAnonymous()
               .RequireRateLimiting("auth-anti-spam")
               .ProducesBadRequest()
               .ProducesNotFound()
               .Produces<ConnexionReponse>();

          builder.MapPost("discord-lier", DiscordLierAsync)
               .WithDescription("Lier son compte à Discord OAuth2")
               .AllowAnonymous()
               .RequireRateLimiting("auth-anti-spam")
               .ProducesBadRequest()
               .Produces<ConnexionReponse>();

          builder.MapDelete("discord-delier", DiscordDelierAsync)
               .WithDescription("Délier son compte Discord")
               .ProducesNoContent();

          builder.MapDelete("supprimer-compte", SupprimerCompteAsync)
               .WithDescription("Supprimer définitivement son propre compte et toutes les données associées")
               .RequireRateLimiting("auth-anti-spam")
               .ProducesBadRequest()
               .ProducesNotFound()
               .ProducesNoContent();

          builder.MapDelete("supprimer-compte/{_idCompte:int}", SupprimerCompteParIdAsync)
               .WithDescription("Supprimer définitivement le compte d'un autre utilisateur (droit PeutSupprimerCompte requis)")
               .RequireRateLimiting("auth-anti-spam")
               .ProducesBadRequest()
               .ProducesNotFound()
               .ProducesNoContent();

          return builder;
     }

     static IResult ConnexionAsync(
          [FromServices] IMdpService _mdpServ,
          [FromServices] IJwtService _jwtServ,
          [FromBody] ConnexionRequete _requete
     )
     {
          if (string.IsNullOrWhiteSpace(_requete.Login))
               return Results.BadRequest("Login ne peut pas être vide");

          if (string.IsNullOrWhiteSpace(_requete.Mdp))
               return Results.BadRequest("Le mot de passe ne peut pas être vide");

          using var db = new LiteDatabase(Constant.BDD_NOM);

          var infoLogin = db.GetCollection<Personnage>()
               .Query()
               .Include(x => x.DroitGroupe)
               .Where(x => x.Login == _requete.Login)
               .FirstOrDefault();

          if(infoLogin is null || !_mdpServ.VerifierHash(_requete.Mdp, infoLogin.Mdp ?? ""))
               return Results.NotFound("Le login ou le mot de passe est incorrect");

          return ConstruireConnexionReponse(db, _jwtServ, infoLogin);
     }

     static IResult ConstruireConnexionReponse(LiteDatabase _db, IJwtService _jwtServ, Personnage _perso)
     {
          if (_perso.DroitGroupe is null)
               return Results.BadRequest("Vous n'avez aucun droit, contacter un administrateur");

          string jwt = _jwtServ.Generer([
               new Claim("id", _perso.Id.ToString())
          ]);

          int nbPointBanque = _db.GetCollection<Banque>().Query().First().Argent;

          var retour = new ConnexionReponse
          {
               Jwt = jwt,
               Nom = _perso.Nom,
               NbPointBoutique = _perso.NbPointBoutique,
               NbPointBanque = nbPointBanque,
               Droit = _perso.DroitGroupe.VersReponse(),
               Parametre = _perso.Parametre,
               DiscordLie = !string.IsNullOrWhiteSpace(_perso.DiscordId)
          };

          return Results.Extensions.Ok(retour, ConnexionReponseContext.Default);
     }

     static IResult InscriptionAsync(
          [FromServices] IMemoryCache _cache,
          [FromServices] IMdpService _mdpServ,
          [FromBody] InscriptionRequete _requete
     )
     {
          if (string.IsNullOrWhiteSpace(_requete.Login) || _requete.Login.Length > 30)
               return Results.BadRequest("Le login est obligatoire (30 caractères max).");

          if (string.IsNullOrWhiteSpace(_requete.Mdp) || _requete.Mdp.Length < 8)
               return Results.BadRequest("Le mot de passe doit contenir au moins 8 caractères.");

          using var db = new LiteDatabase(Constant.BDD_NOM);

          var personnageCol = db.GetCollection<Personnage>();

          if (personnageCol.Exists(x => x.Login == _requete.Login))
               return Results.BadRequest("Le login existe déjà");

          var specialite = db.GetCollection<Specialite>().Query()
               .Where(x => x.Id == _requete.IdSpecialite)
               .Select(x => new { x.Id, x.EstNavy })
               .FirstOrDefault();

          if (specialite is null)
               return Results.BadRequest("Spécialité existe pas");

          var idPlaneteOrigine = db.GetCollection<PlaneteOrigine>().Query()
               .Where(x => x.Id == _requete.IdPlaneteOrigine)
               .Select(x => x.Id)
               .FirstOrDefault();

          if (idPlaneteOrigine is 0)
               return Results.BadRequest("Planete existe pas");

          var idGrade = db.GetCollection<Grade>().Query()
               .OrderBy(x => x.Ordre)
               .Where(x => x.Conserne == (specialite.EstNavy ?  1 : 2))
               .Select(x => x.Id)
               .FirstOrDefault();

          var idDroitGroupeDefaut = db.GetCollection<DroitGroupe>()
               .Query()
               .Where(x => x.EstDefaut)
               .FirstOrDefault()?.Id;

          var personnage = new Personnage
          {
               DateNaissance = _requete.DateNaissance.XSS(),
               EtatService = _requete.EtatService?.XSS(),
               Grade = new Grade { Id = idGrade },
               Login = _requete.Login,
               Matricule = _requete.Matricule.XSS(),
               Mdp = _mdpServ.Hasher(_requete.Mdp),
               Nom = _requete.Nom.XSS(),
               NomDiscord = _requete.NomDiscord.XSS(),
               PlaneteOrigine = new PlaneteOrigine { Id = idPlaneteOrigine },
               Specialite = new Specialite { Id = specialite.Id },
               DateDerniereParticipation = null,
               DateCreation = DateTime.Now,
               DroitGroupe = idDroitGroupeDefaut.HasValue ? new DroitGroupe { Id = idDroitGroupeDefaut.Value } : null,
              GroupeSanguin = _requete.GroupeSanguin.XSS(),
              Parametre = new() { SonActiver = false, ThemeSombreActiver = true, Volume = 0.2 }
          };

          personnageCol.Insert(personnage);

          _cache.Remove("listePartiellePersonnage");

          return Results.NoContent();
     }

     static IResult DiscordUrlAsync(
          HttpContext _httpContext,
          [FromServices] IConfiguration _config,
          [FromServices] IMemoryCache _cache,
          [FromQuery] string mode = "login"
     )
     {
          string? clientId = _config["Discord:ClientId"];
          string? redirectUri = _config["Discord:RedirectUri"];

          if (string.IsNullOrWhiteSpace(clientId) || string.IsNullOrWhiteSpace(redirectUri))
               return Results.BadRequest("Discord OAuth2 n'est pas configuré sur le serveur (ClientId / RedirectUri manquants).");

          string state = "login";
          if (mode == "link")
          {
               int idPerso = _httpContext.RecupererIdPersonnage();
               if (idPerso <= 0)
                    return Results.Unauthorized();

               string nonce = Convert.ToHexString(RandomNumberGenerator.GetBytes(16));
               _cache.Set($"discord-link:{nonce}", idPerso, TimeSpan.FromMinutes(5));
               state = $"link:{nonce}";
          }

          string url = $"https://discord.com/oauth2/authorize?client_id={Uri.EscapeDataString(clientId)}&response_type=code&redirect_uri={Uri.EscapeDataString(redirectUri)}&scope=identify&state={Uri.EscapeDataString(state)}";

          return Results.Ok(url);
     }

     async static Task<IResult> DiscordConnexionAsync(
          [FromServices] IHttpClientFactory _httpFactory,
          [FromServices] IConfiguration _config,
          [FromServices] IJwtService _jwtServ,
          [FromBody] DiscordCodeRequete _requete
     )
     {
          if (string.IsNullOrWhiteSpace(_requete.Code))
               return Results.BadRequest("Code Discord manquant");

          var discordUser = await EchangerCodeDiscordAsync(_httpFactory, _config, _requete.Code);
          if (discordUser is null)
               return Results.BadRequest("Impossible de vérifier le compte Discord");

          using var db = new LiteDatabase(Constant.BDD_NOM);

          var perso = db.GetCollection<Personnage>()
               .Query()
               .Include(x => x.DroitGroupe)
               .Where(x => x.DiscordId == discordUser.Value.Id)
               .FirstOrDefault();

          if (perso is null)
               return Results.NotFound("Aucun compte n'est lié à ce compte Discord. Connectez-vous d'abord avec vos identifiants puis liez Discord dans les paramètres.");

          return ConstruireConnexionReponse(db, _jwtServ, perso);
     }

     async static Task<IResult> DiscordLierAsync(
          HttpContext _httpContext,
          [FromServices] IHttpClientFactory _httpFactory,
          [FromServices] IConfiguration _config,
          [FromServices] IMemoryCache _cache,
          [FromServices] IJwtService _jwtServ,
          [FromBody] DiscordLierRequete _requete
     )
     {
          if (string.IsNullOrWhiteSpace(_requete.Code) || string.IsNullOrWhiteSpace(_requete.State) || !_requete.State.StartsWith("link:"))
               return Results.BadRequest("Paramètres Discord invalides");

          string nonce = _requete.State["link:".Length..];
          if (!_cache.TryGetValue($"discord-link:{nonce}", out int idPersonnage) || idPersonnage <= 0)
               return Results.BadRequest("Session de liaison expirée, veuillez réessayer.");

          _cache.Remove($"discord-link:{nonce}");

          var discordUser = await EchangerCodeDiscordAsync(_httpFactory, _config, _requete.Code);
          if (discordUser is null)
               return Results.BadRequest("Impossible de vérifier le compte Discord");

          using var db = new LiteDatabase(Constant.BDD_NOM);

          var col = db.GetCollection<Personnage>();
          if (col.Exists(x => x.DiscordId == discordUser.Value.Id && x.Id != idPersonnage))
               return Results.BadRequest("Ce compte Discord est déjà lié à un autre personnage.");

          var perso = col.Include(x => x.DroitGroupe).FindById(idPersonnage);
          if (perso is null)
               return Results.NotFound("Personnage introuvable");

          perso.DiscordId = discordUser.Value.Id;
          col.Update(perso);

          back.Services.LogAuditService.Enregistrer(
               db,
               _httpContext,
               "Sécurité",
               "Liaison compte Discord",
               $"Compte Discord @{discordUser.Value.Username} ({discordUser.Value.Id}) lié.",
               "Important",
               perso.Nom
          );

          return ConstruireConnexionReponse(db, _jwtServ, perso);
     }

     static IResult DiscordDelierAsync(HttpContext _httpContext)
     {
          int idPersonnage = _httpContext.RecupererIdPersonnage();
          using var db = new LiteDatabase(Constant.BDD_NOM);

          var col = db.GetCollection<Personnage>();
          var perso = col.FindById(idPersonnage);
          if (perso is null)
               return Results.NotFound("Personnage introuvable");

          perso.DiscordId = null;
          col.Update(perso);

          back.Services.LogAuditService.Enregistrer(
               db,
               _httpContext,
               "Sécurité",
               "Déliaison compte Discord",
               "Compte Discord dissocié.",
               "Important",
               perso.Nom
          );

          return Results.NoContent();
     }

     static IResult SupprimerCompteAsync(
          HttpContext _httpContext,
          [FromServices] IMemoryCache _cache,
          [FromBody] SupprimerCompteRequete _requete
     )
     {
          if (string.IsNullOrWhiteSpace(_requete.Confirmation))
               return Results.BadRequest("La confirmation est obligatoire.");

          int idAppelant = _httpContext.RecupererIdPersonnage();
          if (idAppelant <= 0)
               return Results.Unauthorized();

          using var db = new LiteDatabase(Constant.BDD_NOM);
          var persoCol = db.GetCollection<Personnage>();

          var appelant = persoCol.FindById(idAppelant);
          if (appelant is null)
               return Results.NotFound("Compte introuvable.");

          int idCompte = appelant.IdCompte is > 0 ? appelant.IdCompte.Value : appelant.Id;
          var comptePrincipal = appelant.Id == idCompte ? appelant : (persoCol.FindById(idCompte) ?? appelant);

          if (string.IsNullOrWhiteSpace(comptePrincipal.Nom)
              || !string.Equals(_requete.Confirmation.Trim(), comptePrincipal.Nom.Trim(), StringComparison.Ordinal))
               return Results.BadRequest("Le texte de confirmation ne correspond pas.");

          var (nbPersos, nbMorts) = PurgerCompte(db, idCompte);
          _cache.Remove("listePartiellePersonnage");

          // Journal d'audit anonymisé
          back.Services.LogAuditService.Enregistrer(
               db,
               _httpContext,
               "Sécurité",
               "Suppression de compte",
               $"Compte #{idCompte} supprimé définitivement par l'utilisateur ({nbPersos} personnage(s), {nbMorts} KIA/MIA).",
               "Critique",
               $"Compte #{idCompte}"
          );

          return Results.NoContent();
     }

     static IResult SupprimerCompteParIdAsync(
          HttpContext _httpContext,
          [FromServices] IMemoryCache _cache,
          [FromRoute] int _idCompte,
          [FromBody] SupprimerCompteRequete _requete
     )
     {
          if (_idCompte <= 0)
               return Results.BadRequest("Identifiant de compte invalide.");

          if (string.IsNullOrWhiteSpace(_requete.Confirmation))
               return Results.BadRequest("La confirmation est obligatoire.");

          int idAppelant = _httpContext.RecupererIdPersonnage();
          if (idAppelant <= 0)
               return Results.Unauthorized();

          using var db = new LiteDatabase(Constant.BDD_NOM);
          var persoCol = db.GetCollection<Personnage>();

          var appelant = persoCol.Include(x => x.DroitGroupe).FindById(idAppelant);
          if (appelant is null)
               return Results.Unauthorized();

          if (appelant.IdCompte is > 0)
               appelant = persoCol.Include(x => x.DroitGroupe).FindById(appelant.IdCompte.Value) ?? appelant;

          if (appelant.DroitGroupe?.PeutSupprimerCompte != true)
               return Results.Forbid();

          var cible = persoCol.FindById(_idCompte);
          if (cible is null)
               return Results.NotFound("Compte introuvable.");

          int idCompteCible = cible.IdCompte is > 0 ? cible.IdCompte.Value : cible.Id;
          var comptePrincipalCible = cible.Id == idCompteCible ? cible : (persoCol.FindById(idCompteCible) ?? cible);

          if (comptePrincipalCible.EstPnj)
               return Results.BadRequest("Un PNJ ne possède pas de compte.");

          if (string.IsNullOrWhiteSpace(comptePrincipalCible.Nom)
              || !string.Equals(_requete.Confirmation.Trim(), comptePrincipalCible.Nom.Trim(), StringComparison.Ordinal))
               return Results.BadRequest("Le texte de confirmation ne correspond pas.");

          string nomCible = comptePrincipalCible.Nom;
          var (nbPersos, nbMorts) = PurgerCompte(db, idCompteCible);
          _cache.Remove("listePartiellePersonnage");

          back.Services.LogAuditService.Enregistrer(
               db,
               _httpContext,
               "Sécurité",
               "Suppression de compte (administration)",
               $"Compte #{idCompteCible} ({nomCible}) supprimé définitivement par {appelant.Nom} ({nbPersos} personnage(s), {nbMorts} KIA/MIA).",
               "Critique",
               appelant.Nom
          );

          return Results.NoContent();
     }

     static (int NbPersonnages, int NbMorts) PurgerCompte(LiteDatabase _db, int _idCompte)
     {
          var persoCol = _db.GetCollection<Personnage>();

          var personnagesDuCompte = persoCol.Query()
               .Where(x => x.Id == _idCompte || x.IdCompte == _idCompte)
               .ToList();

          var idsPersonnages = personnagesDuCompte.Select(x => x.Id).ToHashSet();

          // 1. Photos et personnages secondaires liés
          foreach (var p in personnagesDuCompte)
          {
               if (!string.IsNullOrWhiteSpace(p.NomFichierPhotoIdentite))
               {
                    var chemin = Path.Join(Environment.CurrentDirectory, Constant.CHEMIN_IMG_PERSONNAGE + Path.GetFileName(p.NomFichierPhotoIdentite));
                    if (File.Exists(chemin))
                         File.Delete(chemin);
               }

               if (p.PersonnageSecondaire is not null)
               {
                    var persoSec = _db.GetCollection<PersonnageSecondaire>().FindById(p.PersonnageSecondaire.Id);
                    if (persoSec?.NomFichierPhotoIdentite is not null)
                    {
                         var cheminSec = Path.Join(Environment.CurrentDirectory, Constant.CHEMIN_IMG_PERSONNAGE + Path.GetFileName(persoSec.NomFichierPhotoIdentite));
                         if (File.Exists(cheminSec))
                              File.Delete(cheminSec);
                    }
                    _db.GetCollection<PersonnageSecondaire>().Delete(p.PersonnageSecondaire.Id);
               }
          }

          // 2. Personnages morts (KIA/MIA) et historique de votes
          int nbMorts = _db.GetCollection<PersonnageMort>().DeleteMany(x => x.IdCompte == _idCompte);
          _db.GetCollection<VoteHistorique>().DeleteMany(x => x.IdCompte == _idCompte);

          // 3. BoutiquePrix (retirer les références aux personnages du compte)
          var boutiquePrixCol = _db.GetCollection<BoutiquePrix>();
          var prixModifies = boutiquePrixCol.FindAll()
               .Where(bp => bp.ListePersonnage.Any(p => idsPersonnages.Contains(p.Id)))
               .ToList();
          foreach (var bp in prixModifies)
               bp.ListePersonnage.RemoveAll(p => idsPersonnages.Contains(p.Id));
          if (prixModifies.Count > 0)
               boutiquePrixCol.Update(prixModifies);

          // 4. Slots ORBAT
          var orbatCol = _db.GetCollection<Orbat>();
          var orbats = orbatCol.FindAll().ToList();
          var orbatsModifies = new List<Orbat>();
          foreach (var orbat in orbats)
          {
               bool modifie = false;
               foreach (var slot in orbat.ListeSlot)
               {
                    if (slot.Personnage is not null && idsPersonnages.Contains(slot.Personnage.Id))
                    {
                         slot.Personnage = null;
                         modifie = true;
                    }
               }
               if (modifie)
                    orbatsModifies.Add(orbat);
          }
          if (orbatsModifies.Count > 0)
               orbatCol.Update(orbatsModifies);

          // 5. Propositions d'achat
          var propCol = _db.GetCollection<PropositionAchat>();
          var propIds = propCol.FindAll()
               .Where(p => p.Personnage is not null && idsPersonnages.Contains(p.Personnage.Id))
               .Select(p => p.Id)
               .ToHashSet();
          if (propIds.Count > 0)
               propCol.DeleteMany(p => propIds.Contains(p.Id));

          // 6. Suppression des personnages du compte
          if (idsPersonnages.Count > 0)
               persoCol.DeleteMany(p => idsPersonnages.Contains(p.Id));

          return (idsPersonnages.Count, nbMorts);
     }

     async static Task<(string Id, string Username)?> EchangerCodeDiscordAsync(
          IHttpClientFactory _httpFactory,
          IConfiguration _config,
          string _code
     )
     {
          string? clientId = _config["Discord:ClientId"];
          string? clientSecret = _config["Discord:ClientSecret"];
          string? redirectUri = _config["Discord:RedirectUri"];

          if (string.IsNullOrWhiteSpace(clientId) || string.IsNullOrWhiteSpace(clientSecret) || string.IsNullOrWhiteSpace(redirectUri))
               return null;

          var client = _httpFactory.CreateClient();

          using var tokenContent = new FormUrlEncodedContent(new Dictionary<string, string>
          {
               ["client_id"] = clientId,
               ["client_secret"] = clientSecret,
               ["grant_type"] = "authorization_code",
               ["code"] = _code,
               ["redirect_uri"] = redirectUri
          });

          using var tokenResp = await client.PostAsync("https://discord.com/api/oauth2/token", tokenContent);
          if (!tokenResp.IsSuccessStatusCode)
               return null;

          var tokenJson = JsonNode.Parse(await tokenResp.Content.ReadAsStringAsync());
          string? accessToken = tokenJson?["access_token"]?.GetValue<string>();
          if (string.IsNullOrWhiteSpace(accessToken))
               return null;

          using var userReq = new HttpRequestMessage(HttpMethod.Get, "https://discord.com/api/users/@me");
          userReq.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);

          using var userResp = await client.SendAsync(userReq);
          if (!userResp.IsSuccessStatusCode)
               return null;

          var userJson = JsonNode.Parse(await userResp.Content.ReadAsStringAsync());
          string? discordId = userJson?["id"]?.GetValue<string>();
          string? username = userJson?["username"]?.GetValue<string>() ?? "Discord";

          if (string.IsNullOrWhiteSpace(discordId))
               return null;

          return (discordId, username);
     }
}

public sealed record DiscordCodeRequete(string Code);
public sealed record DiscordLierRequete(string Code, string State);
public sealed record SupprimerCompteRequete(string Confirmation);
