using back.Extensions;
using back.Models;
using back.ModelsExport;
using back.ModelsImport;
using LiteDB;
using Microsoft.AspNetCore.Mvc;

namespace back.Routes;

public static class BoutiqueRoute
{
     public static RouteGroupBuilder AjouterRouteBoutique(this RouteGroupBuilder builder)
     {
          builder.MapGet("lister", ListerAsync)
               .WithDescription("Lister les objets de la boutique")
               .ProducesNotFound()
               .Produces<BoutiqueReponse[]>();

          builder.MapGet("lister-admin", (Delegate)ListerAdminAsync)
               .WithDescription("Lister tout les objets de la boutique en mode admin")
               .ProducesNotFound()
               .Produces<BoutiqueAdminReponse[]>();

          builder.MapGet("config", (Delegate)RecupererConfigAsync)
               .WithDescription("Savoir si la boutique est verrouillée")
               .Produces<bool>();

          builder.MapPatch("basculer-blocage", (Delegate)BasculerBlocageBoutiqueAsync)
               .WithDescription("Verrouiller ou déverrouiller les achats dans toute la boutique")
               .Produces<bool>();

          builder.MapPatch("basculer-blocage-item/{idBoutique:int}", (Delegate)BasculerBlocageItemAsync)
               .WithDescription("Verrouiller ou déverrouiller un objet à l'achat")
               .ProducesNotFound()
               .Produces<bool>();

          builder.MapPost("ajouter", AjouterAsync)
               .WithDescription("Ajouter un nouvel objet a l'achat dans la boutique")
               .ProducesBadRequest()
               .ProducesCreated<int>();

          builder.MapPost("acheter", AcheterAsync)
               .WithDescription("Acheter un objet dans la boutique")
               .ProducesBadRequest()
               .ProducesNoContent();

          builder.MapPut("modifier/{idBoutique:int}", ModifierAsync)
               .WithDescription("Modifier un objet de la boutique")
               .ProducesNotFound()
               .ProducesBadRequest()
               .ProducesNoContent();

          builder.MapDelete("supprimer/{idBoutique:int}", SupprimerAsync)
               .WithDescription("Supprimer un objet de la boutique")
               .ProducesNotFound()
               .ProducesNoContent();

          builder.MapDelete("supprimer-tout", (Delegate)SupprimerToutAsync)
               .WithDescription("Supprimer toute la boutique et les objets des joueurs")
               .ProducesNoContent();

          builder.MapDelete("supprimer-objet-personnage/{idPersonnage:int}/{idBoutique:int}", SupprimerObjetPersonnageAsync)
               .WithDescription("Supprimer un objet de l'inventaire d'un joueur")
               .ProducesNotFound()
               .ProducesNoContent();

          return builder;
     }

     static int RecupererIdComptePrincipal(Personnage _personnage)
          => _personnage.IdCompte is > 0 ? _personnage.IdCompte.Value : _personnage.Id;

     static HashSet<int> RecupererIdsCompte(LiteDatabase _db, int _idComptePrincipal)
          => _db.GetCollection<Personnage>().Query()
               .Where(x => x.Id == _idComptePrincipal || x.IdCompte == _idComptePrincipal)
               .Select(x => x.Id)
               .ToEnumerable()
               .ToHashSet();

     async static Task<IResult> ListerAsync(
          HttpContext _httpContext,
          [FromQuery(Name = "idPersonnage")] int _idPersonnage = 0,
          [FromQuery(Name = "posseder")] bool _possederUniquement = false
     )
     {
          int idPersonnage = _idPersonnage <= 0 ? _httpContext.RecupererIdPersonnage() : _idPersonnage;

          using var db = new LiteDatabase(Constant.BDD_NOM);

          var personnage = db.GetCollection<Personnage>()
               .Include(x => x.Specialite)
               .FindById(idPersonnage);

          if (personnage is null)
               return Results.NotFound("Le personnage n'existe pas");

          int idComptePrincipal = RecupererIdComptePrincipal(personnage);
          var idsCompte = RecupererIdsCompte(db, idComptePrincipal);
          var specialite = personnage.Specialite;

          // lister les objets achetés (communs au compte, restreints par la spécialité du personnage)
          if(_possederUniquement)
          {
               var personnagesDuCompte = db.GetCollection<Personnage>()
                    .Include(x => x.ListeBoutiquePrix)
                    .Include(x => x.ListeBoutiquePrix.Select(y => y.Boutique))
                    .Include(x => x.ListeBoutiquePrix.Select(y => y.ListeSpecialiteRequise))
                    .Query()
                    .Where(x => x.Id == idComptePrincipal || x.IdCompte == idComptePrincipal)
                    .ToList();

               var objetsCompte = personnagesDuCompte
                    .SelectMany(x => x.ListeBoutiquePrix)
                    .Where(x => x != null && x.Boutique != null)
                    .GroupBy(x => x.Id)
                    .Select(g => g.First());

               if (specialite?.Id is not 0 and not null)
               {
                    objetsCompte = objetsCompte.Where(y =>
                         y.ListeSpecialiteRequise.Count == 0 ||
                         y.ListeSpecialiteRequise.Any(z => z.Id == specialite.Id)
                    );
               }

               var listePosseder = objetsCompte
                    .GroupBy(x => x.Boutique.Id)
                    .Select(x =>
                    {
                         var boutiquePrix = x.OrderBy(p => p.Ordre).Last();

                         return new BoutiqueReponse
                         {
                              Id = boutiquePrix.Boutique.Id,
                              IdPrix = boutiquePrix.Id,
                              Nom = boutiquePrix.Nom,
                              Description = boutiquePrix.Boutique.Description,
                              Prix = boutiquePrix.Prix,
                              EstPosseder = true,
                              UrlImageObjet = boutiquePrix.Boutique.NomFichier != null ? _httpContext.Request.Scheme + "://" + _httpContext.Request.Host.Value + _httpContext.Request.PathBase.Value + Constant.CHEMIN_IMG_BOUTIQUE + boutiquePrix.Boutique.NomFichier : ""
                         };
                    }).ToArray();

               return Results.Extensions.Ok(listePosseder, BoutiqueReponseContext.Default);
          }

          var liste = db.GetCollection<Boutique>()
               .Query()
              .Include(x => x.ListePrix)
              .ToArray();
              
          if(specialite?.Id is not 0 and not null)
          {
               liste = liste.Where(x =>
                    x.ListePrix.Any(y =>
                         y.ListeSpecialiteRequise.Count == 0 || 
                         y.ListeSpecialiteRequise.Any(z => z.Id == specialite!.Id)
                    )
               ).ToArray();
          }

          var retour = liste.Select(x =>
          {
               // recupere la liste des objet que le compte a acheter
               var listeAchatPersonnage = x.ListePrix.OrderBy(x => x.Ordre)
                    .Where(y => y.ListePersonnage.Any(z => idsCompte.Contains(z.Id)))
                    .ToArray();

               var objetBoutique = new BoutiqueReponse
               {
                    Id = x.Id,
                    Description = x.Description,
                    EstPosseder = false,
                    EstBloquer = x.EstBloquer,
                    UrlImageObjet = x.NomFichier != null ? _httpContext.Request.Scheme + "://" + _httpContext.Request.Host.Value + _httpContext.Request.PathBase.Value + Constant.CHEMIN_IMG_BOUTIQUE + x.NomFichier : ""
               };

               // rien acheter => premier objet
               if(listeAchatPersonnage.Length is 0)
               {
                    var premierBoutiquePrix = x.ListePrix[0];

                    objetBoutique.IdPrix = premierBoutiquePrix.Id;
                    objetBoutique.Nom = premierBoutiquePrix.Nom;
                    objetBoutique.Prix = premierBoutiquePrix.Prix;
               }
               else
               {
                    // un objet suivant est disponible
                    if(x.ListePrix.Count > listeAchatPersonnage.Length)
                    {
                         var boutiqueAchat = x.ListePrix[listeAchatPersonnage.Length];

                         objetBoutique.IdPrix = boutiqueAchat.Id;
                         objetBoutique.Nom = boutiqueAchat.Nom;
                         objetBoutique.Prix = boutiqueAchat.Prix;
                    }
                    else
                    {
                         var dernierAchat = listeAchatPersonnage.Last();

                         objetBoutique.EstPosseder = true;
                         objetBoutique.IdPrix = dernierAchat.Id;
                         objetBoutique.Nom = dernierAchat.Nom;
                         objetBoutique.Prix = dernierAchat.Prix;
                    }
               }

               return objetBoutique;
          }).ToArray();
               
          return Results.Extensions.Ok(retour, BoutiqueReponseContext.Default);
     }

     async static Task<IResult> ListerAdminAsync(
          HttpContext _httpContext
     )
     {
          using var db = new LiteDatabase(Constant.BDD_NOM);

          var liste = db.GetCollection<Boutique>().Include(x => x.ListePrix)
               .Query()
               .ToArray()
               .Select(x => new BoutiqueAdminReponse
               {
                     Id = x.Id,
                     Titre = x.Titre,
                     Description = x.Description,
                     EstBloquer = x.EstBloquer,
                     UrlImageObjet = x.NomFichier != null ? _httpContext.Request.Scheme + "://" + _httpContext.Request.Host.Value + _httpContext.Request.PathBase.Value + Constant.CHEMIN_IMG_BOUTIQUE + x.NomFichier : "",
                     ListePrix = x.ListePrix.Select(y => new BoutiqueAdminPrixReponse
                     {
                          Id = y.Id,
                          Nom = y.Nom,
                          Ordre = y.Ordre,
                          Prix = y.Prix,
                          ListeIdSpecialiteRequise = y.ListeSpecialiteRequise.Select(x => x.Id).ToArray()
                     }).ToArray()
               }).ToArray();

          return Results.Extensions.Ok(liste, BoutiqueAdminReponseContext.Default);
     }

     async static Task<IResult> AjouterAsync(
          [FromBody] BoutiqueRequete _requete
     )
     {
          if (_requete.Description is not null && string.IsNullOrWhiteSpace(_requete.Description))
               return Results.BadRequest("La description ne peut pas être vide");

          if (_requete.ListePrix.Length == 0)
               return Results.BadRequest("Il doit y avoir au moins un prix dans la liste");

          foreach (var element in _requete.ListePrix)
          {
               if (string.IsNullOrWhiteSpace(element.Nom))
                    return Results.BadRequest("Le nom ne peut pas ête vide");

               if (element.Ordre < 0)
                    return Results.BadRequest("L'ordre ne peut pas être négatif");

               if (element.Prix <= 0)
                    return Results.BadRequest("Le prix doit être supérieur à zéro");
          }

          using var db = new LiteDatabase(Constant.BDD_NOM);

          var boutique = new Boutique
          {
               Titre = _requete.Titre.XSS(),
               Description = _requete.Description?.XSS()
          };

          db.GetCollection<Boutique>().Insert(boutique);

          var listePrix = _requete.ListePrix.Select(x => new BoutiquePrix
          {
               Nom = x.Nom.XSS(),
               Prix = x.Prix,
               Ordre = x.Ordre,
               Boutique = boutique,
               ListePersonnage = [],
               ListeSpecialiteRequise = x.ListeIdSpecialiteRequise.Select(y => new Specialite { Id = y }).ToList()
          })
          .ToList();

          db.GetCollection<BoutiquePrix>().Insert(listePrix);
          boutique.ListePrix.AddRange(listePrix);

          db.GetCollection<Boutique>().Update(boutique);

          return Results.Created("", boutique.Id);
     }

     async static Task<IResult> AcheterAsync(
          HttpContext _httpContext,
          [FromBody] BoutiqueAcheterRequete _requete
     )
     {
          if (_requete.IdBoutique <= 0 || _requete.IdBoutiquePrix <= 0)
               return Results.NotFound("L'objet n'existe pas");

          var idPersonnage = _httpContext.RecupererIdPersonnage();

          using var db = new LiteDatabase(Constant.BDD_NOM);

          if (ObtenirConfigBoutique(db).EstBloquee)
               return Results.BadRequest("La boutique est actuellement verrouillée.");

          var itemBoutique = db.GetCollection<Boutique>().FindById(_requete.IdBoutique);
          if (itemBoutique is null)
               return Results.NotFound("L'objet n'existe pas");

          if (itemBoutique.EstBloquer)
               return Results.BadRequest("Cet objet est actuellement bloqué à l'achat.");

          var personnage = db.GetCollection<Personnage>().FindById(idPersonnage);
          if (personnage is null)
               return Results.NotFound("Le personnage n'existe pas");

          int idComptePrincipal = RecupererIdComptePrincipal(personnage);
          var idsCompte = RecupererIdsCompte(db, idComptePrincipal);

          var listeBoutiquePrix = db.GetCollection<BoutiquePrix>().Query()
               .OrderBy(x => x.Ordre)
               .Where(x => x.Boutique.Id == _requete.IdBoutique)
               .ToArray();

          if(!listeBoutiquePrix.Any(x => x.Id == _requete.IdBoutiquePrix))
               return Results.NotFound("L'objet n'existe pas");

          foreach (var element in listeBoutiquePrix)
          {
               var estPosseder = element.ListePersonnage.Any(x => idsCompte.Contains(x.Id));

               if (element.Id == _requete.IdBoutiquePrix)
               {
                    if (estPosseder)
                         return Results.BadRequest("Vous possédez déjà cette objet");

                    break;
               }

               if (!estPosseder)
                    return Results.BadRequest("Vous devez acheter l'objet précédent");
          }

          var boutique = listeBoutiquePrix.First(x => x.Id == _requete.IdBoutiquePrix);

          var persoCol = db.GetCollection<Personnage>();
          var comptePrincipal = personnage.Id == idComptePrincipal
               ? personnage
               : (persoCol.FindById(idComptePrincipal) ?? personnage);

          if (boutique.Prix > comptePrincipal.NbPointBoutique)
               return Results.BadRequest("Vous n'avez pas assez de point");

          boutique.ListePersonnage.Add(comptePrincipal);
          db.GetCollection<BoutiquePrix>().Update(boutique);

          comptePrincipal.ListeBoutiquePrix.Add(boutique);
          comptePrincipal.NbPointBoutique -= boutique.Prix;
          persoCol.Update(comptePrincipal);

          return Results.NoContent();
     }

     async static Task<IResult> ModifierAsync(
          [FromBody] BoutiqueModifierRequete _requete,
          [FromRoute(Name = "idBoutique")] int _idBoutique
     )
     {
          if (_idBoutique <= 0)
               return Results.NotFound("L'objet n'existe pas");

          if (_requete.Description is not null && string.IsNullOrWhiteSpace(_requete.Description))
               return Results.BadRequest("La description ne peut pas être vide");

          if (string.IsNullOrWhiteSpace(_requete.Titre))
               return Results.BadRequest("Le titre ne peut pas être vide");

          if (_requete.ListePrix.Length == 0)
               return Results.BadRequest("Il doit y avoir au moins un prix dans la liste");

          using var db = new LiteDatabase(Constant.BDD_NOM);

          var boutique = db.GetCollection<Boutique>().Include(x => x.ListePrix).FindById(_idBoutique);

          if (boutique is null)
               return Results.NotFound("L'objet n'existe pas");

          var listeIdPrixRequete = _requete.ListePrix.Select(x =>  x.Id).ToArray();
          var listeIdPrixSupprimer = boutique.ListePrix
               .Where(x =>  !listeIdPrixRequete.Contains(x.Id))
               .Select(x => new BsonValue(x.Id))
               .ToArray();

          if(listeIdPrixSupprimer.Length > 0)
          {
               db.GetCollection<BoutiquePrix>().DeleteMany(Query.In("_id", listeIdPrixSupprimer));

               var personnageCol = db.GetCollection<Personnage>();
               var personnagesAModifier = personnageCol
                    .Find($"ListeBoutiquePrix[*].$id ANY IN [{string.Join(",", listeIdPrixSupprimer)}]")
                    .ToList();

               foreach (var element in personnagesAModifier)
               {
                    element.ListeBoutiquePrix.RemoveAll(x => listeIdPrixSupprimer.Contains(x.Id));
                    personnageCol.Update(element);
               }
          }

          boutique.Description = _requete.Description?.XSS();
          boutique.Titre = _requete.Titre.XSS();

          var dictListePrix = boutique.ListePrix.ToDictionary(x => x.Id);
          var boutiquePrixCol = db.GetCollection<BoutiquePrix>();

          boutique.ListePrix = _requete.ListePrix.Select(x =>
          {
               if (x.Id.HasValue && dictListePrix.TryGetValue(x.Id.Value, out var boutiquePrix))
               {
                    boutiquePrix.Nom = x.Nom.XSS();
                    boutiquePrix.Ordre = x.Ordre;
                    boutiquePrix.Prix = x.Prix;
                    boutiquePrix.ListeSpecialiteRequise = x.ListeIdSpecialiteRequise
                         .Select(y => new Specialite { Id = y })
                         .ToList();

                    boutiquePrixCol.Update(boutiquePrix);
                    return boutiquePrix;
               }

               var nouveauBoutiquePrix = new BoutiquePrix
               {
                    Nom = x.Nom.XSS(),
                    Prix = x.Prix,
                    Ordre = x.Ordre,
                    Boutique = new Boutique { Id = _idBoutique },
                    ListeSpecialiteRequise = x.ListeIdSpecialiteRequise
                         .Select(y => new Specialite { Id = y })
                         .ToList()
               };

               boutiquePrixCol.Insert(nouveauBoutiquePrix);
               return nouveauBoutiquePrix;

          }).ToList();

          db.GetCollection<Boutique>().Update(boutique);

          return true ? Results.NoContent() : Results.NotFound("L'objet n'existe pas");
     }

     async static Task<IResult> SupprimerAsync(
          [FromRoute(Name = "idBoutique")] int _idBoutique
     )
     {
          if (_idBoutique <= 0)
               return Results.NotFound("La boutique n'existe pas");

          using var db = new LiteDatabase(Constant.BDD_NOM);

          var nomFichier = db.GetCollection<Boutique>().Query()
               .Where(x => x.Id == _idBoutique)
               .Select(x => x.NomFichier)
               .FirstOrDefault();

          if(nomFichier is not null)
               File.Delete(Path.Join(Environment.CurrentDirectory, Constant.CHEMIN_IMG_BOUTIQUE + nomFichier));

          bool ok = db.GetCollection<Boutique>().Delete(_idBoutique);

          if(!ok)
               return Results.NotFound("La boutique n'existe pas");

          db.GetCollection<BoutiquePrix>().DeleteMany(x => x.Boutique.Id == _idBoutique);

          var personnageCol = db.GetCollection<Personnage>();
          var listePersonnage = personnageCol
               .Include(x => x.ListeBoutiquePrix)
               .Include(x => x.ListeBoutiquePrix.Select(y => y.Boutique))
               .Query()
               .Where(x => x.ListeBoutiquePrix.Select(y => y.Boutique.Id).Any(y => y == _idBoutique))
               .ToList();

          foreach (var element in listePersonnage)
               element.ListeBoutiquePrix.RemoveAll(x => x.Boutique != null && x.Boutique.Id == _idBoutique);

          personnageCol.Update(listePersonnage);

          return Results.NoContent();
     }

     async static Task<IResult> SupprimerToutAsync(HttpContext _httpContext)
     {
          using var db = new LiteDatabase(Constant.BDD_NOM);

          var dossierImages = Path.Join(Environment.CurrentDirectory, Constant.CHEMIN_IMG_BOUTIQUE);
          if (Directory.Exists(dossierImages))
          {
               foreach (var fichier in Directory.GetFiles(dossierImages))
                    File.Delete(fichier);
          }

          db.GetCollection<Boutique>().DeleteAll();
          db.GetCollection<BoutiquePrix>().DeleteAll();

          var personnageCol = db.GetCollection<Personnage>();
          var listePersonnage = personnageCol.FindAll().ToList();

          foreach (var p in listePersonnage)
          {
               if (p.ListeBoutiquePrix.Count > 0)
               {
                    p.ListeBoutiquePrix.Clear();
                    personnageCol.Update(p);
               }
          }

          back.Services.LogAuditService.Enregistrer(
               db,
               _httpContext,
               "Boutique",
               "Réinitialisation complète de la boutique",
               "Tous les articles de la boutique et les inventaires joueurs ont été vidés.",
               "Critique"
          );

          return Results.NoContent();
     }

     async static Task<IResult> SupprimerObjetPersonnageAsync(
          HttpContext _httpContext,
          [FromRoute(Name = "idPersonnage")] int _idPersonnage,
          [FromRoute(Name = "idBoutique")] int _idBoutique
     )
     {
          if (_idPersonnage <= 0)
               return Results.NotFound("Le personnage n'existe pas");

          using var db = new LiteDatabase(Constant.BDD_NOM);

          var personnageCol = db.GetCollection<Personnage>();
          var personnage = personnageCol.FindById(_idPersonnage);

          if (personnage is null)
               return Results.NotFound("Le personnage n'existe pas");

          int idComptePrincipal = RecupererIdComptePrincipal(personnage);
          var idsCompte = RecupererIdsCompte(db, idComptePrincipal);

          var personnagesDuCompte = personnageCol
               .Include(x => x.ListeBoutiquePrix)
               .Include(x => x.ListeBoutiquePrix.Select(y => y.Boutique))
               .Query()
               .Where(x => x.Id == idComptePrincipal || x.IdCompte == idComptePrincipal)
               .ToList();

          int nbSupprime = 0;
          foreach (var p in personnagesDuCompte)
          {
               int nb = p.ListeBoutiquePrix.RemoveAll(x => x.Boutique != null && x.Boutique.Id == _idBoutique);
               if (nb > 0)
               {
                    nbSupprime += nb;
                    personnageCol.Update(p);
               }
          }

          var boutiquePrixCol = db.GetCollection<BoutiquePrix>();
          var listePrix = boutiquePrixCol.Query()
               .Where(x => x.Boutique.Id == _idBoutique)
               .ToList();

          foreach (var prix in listePrix)
          {
               if (prix.ListePersonnage.RemoveAll(x => idsCompte.Contains(x.Id)) > 0)
                    boutiquePrixCol.Update(prix);
          }

          if (nbSupprime > 0)
          {
               back.Services.LogAuditService.Enregistrer(
                    db,
                    _httpContext,
                    "Boutique",
                    "Retrait d'un objet joueur",
                    $"Objet #{_idBoutique} retiré au compte de {personnage.Nom} (x{nbSupprime}).",
                    "Important"
               );
          }

          return Results.NoContent();
     }

     static ConfigBoutique ObtenirConfigBoutique(LiteDatabase db)
     {
          var col = db.GetCollection<ConfigBoutique>();
          var config = col.FindById(1);
          if (config is not null)
               return config;

          config = new ConfigBoutique { Id = 1, EstBloquee = false };
          col.Insert(config);
          return config;
     }

     static async Task<IResult> RecupererConfigAsync()
     {
          using var db = new LiteDatabase(Constant.BDD_NOM);
          return Results.Ok(ObtenirConfigBoutique(db).EstBloquee);
     }

     static async Task<IResult> BasculerBlocageBoutiqueAsync(HttpContext _httpContext)
     {
          using var db = new LiteDatabase(Constant.BDD_NOM);
          var config = ObtenirConfigBoutique(db);
          config.EstBloquee = !config.EstBloquee;
          db.GetCollection<ConfigBoutique>().Update(config);

          back.Services.LogAuditService.Enregistrer(
               db,
               _httpContext,
               "Boutique",
               config.EstBloquee ? "Verrouillage boutique" : "Déverrouillage boutique",
               config.EstBloquee ? "Les achats dans la boutique ont été suspendus." : "Les achats dans la boutique ont été réactivés.",
               "Important"
          );

          return Results.Ok(config.EstBloquee);
     }

     static async Task<IResult> BasculerBlocageItemAsync(
          HttpContext _httpContext,
          [FromRoute(Name = "idBoutique")] int _idBoutique
     )
     {
          if (_idBoutique <= 0)
               return Results.NotFound("L'objet n'existe pas");

          using var db = new LiteDatabase(Constant.BDD_NOM);
          var col = db.GetCollection<Boutique>();
          var item = col.FindById(_idBoutique);
          if (item is null)
               return Results.NotFound("L'objet n'existe pas");

          item.EstBloquer = !item.EstBloquer;
          col.Update(item);

          back.Services.LogAuditService.Enregistrer(
               db,
               _httpContext,
               "Boutique",
               item.EstBloquer ? "Blocage objet boutique" : "Déblocage objet boutique",
               $"Objet « {item.Titre} » (#{_idBoutique}) {(item.EstBloquer ? "bloqué" : "débloqué")} à l'achat.",
               "Important"
          );

          return Results.Ok(item.EstBloquer);
     }
}
