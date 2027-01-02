using back.Extensions;
using back.Models;
using back.ModelsExport;
using back.ModelsImport;
using LiteDB;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Caching.Memory;
using Services.Mdp;

namespace back.Routes;

public static class PersonnageRoute
{
    public static RouteGroupBuilder AjouterRoutePersonnage(this RouteGroupBuilder builder)
    {
          builder.MapGet("lister", (Delegate)ListerAsync)
               .WithDescription("Lister les personnages")
               .Produces<PersonnageReponse[]>();

          builder.MapGet("lister-mort", ListerMortAsync)
               .WithDescription("Lister les personnages morts")
               .Produces<PersonnageMortReponse[]>()
               .AllowAnonymous()
               .RequireRateLimiting("public-anti-spam");

          builder.MapGet("lister-reserve", ListerReserveAsync)
               .WithDescription("Lister les personnages en reserves")
               .Produces<PersonnageReserveReponse[]>();

          builder.MapGet("lister-comptes", (Delegate)ListerComptesAsync)
               .WithDescription("Lister les comptes avec leurs personnages et objets achetés (admin)")
               .Produces<CompteAdminReponse[]>();

          builder.MapGet("lister-comptes-leger", ListerComptesLegerAsync)
               .WithDescription("Lister tous les comptes (y compris dont le personnage principal est KIA/MIA) pour le rattachement")
               .Produces<CompteLegerReponse[]>();

          builder.MapPost("ajouter", AjouterAsync)
               .WithDescription("Ajouter un nouveau personnage")
               .ProducesBadRequest()
               .ProducesCreated<int>();

          builder.MapPost("ajouter-mon-personnage", AjouterMonPersonnageAsync)
               .WithDescription("Créer un nouveau personnage rattaché à son propre compte (sans crédit ni droit admin)")
               .ProducesBadRequest()
               .ProducesNotFound()
               .ProducesCreated<int>();

          builder.MapPost("ajouter-mort", AjouterMortAsync)
               .WithDescription("Ajouter un nouveau personnage mort")
               .ProducesNotFound()
               .ProducesCreated();

        builder.MapPut("declarer-mort/{idPersonnage:int}", MortAsync)
               .WithDescription("Déclarer mort un personnage")
               .ProducesNotFound()
               .ProducesBadRequest()
               .ProducesNoContent();

        builder.MapPut("modifier/{idPersonnage:int}", ModifierAsync)
               .WithDescription("Modifier un personnage")
               .ProducesNotFound()
               .ProducesBadRequest()
               .ProducesNoContent();

          builder.MapPut("modifier-mort/{idPersonnageMort:int}", ModifierMortAsync)
            .WithDescription("Modifier un personnage")
            .ProducesNotFound()
            .ProducesBadRequest()
            .ProducesNoContent();

          builder.MapPatch("modifier-point", ModifierPointAsync)
               .WithDescription("Ajouter les points du grade aux personnages choisi")
               .ProducesNotFound()
               .ProducesBadRequest()
               .ProducesNoContent();

          builder.MapPatch("modifier-etat-service", ModifierEtatServiceAsync)
               .WithDescription("Modifier son propre état de service")
               .ProducesNotFound()
               .ProducesNoContent();

          builder.MapDelete("supprimer/{idPersonnage:int}", SupprimerAsync)
               .WithDescription("Supprimer un personnage")
               .ProducesNotFound()
               .ProducesNoContent();

          builder.MapDelete("supprimer-mort/{idPersonnageMort:int}", SupprimerMortAsync)
               .WithDescription("Supprimer un personnage")
               .ProducesNotFound()
               .ProducesNoContent();

          builder.MapDelete("supprimer-medaille", SupprimerMedailleAsync)
               .WithDescription("Supprimer une medaille à un personnage")
               .ProducesNotFound()
               .ProducesNoContent();

          return builder;
    }

     static Dictionary<int, int> CalculerOpsGlobalParCompte(
          IEnumerable<Personnage> personnages,
          IEnumerable<(int? IdCompte, int NbOperation)> morts
     )
     {
          var dict = new Dictionary<int, int>();
          foreach (var p in personnages)
          {
               int idCompte = p.IdCompte is > 0 ? p.IdCompte.Value : p.Id;
               dict[idCompte] = dict.GetValueOrDefault(idCompte) + p.NbOperation;
          }
          foreach (var (idCompte, nbOp) in morts)
          {
               if (idCompte is > 0)
                    dict[idCompte.Value] = dict.GetValueOrDefault(idCompte.Value) + nbOp;
          }
          return dict;
     }

     static PersonnageReponse VersPersonnageReponse(
          Personnage x,
          string baseUrl,
          Dictionary<int, string> nomParCompte,
          Dictionary<int, int> pointsParCompte,
          Dictionary<int, int> opsGlobalParCompte
     ) => new()
     {
          Id = x.Id,
          EstFormateur = x.EstFormateur,
          EstFormateurSpecialite = x.EstFormateurSpecialite,
          FormationFaite = x.FormationFaite,
          EstValider = x.Valider,
          EstPnj = x.EstPnj,
          IdCompte = x.IdCompte,
          NomCompte = x.IdCompte.HasValue && nomParCompte.TryGetValue(x.IdCompte.Value, out var nomCompte) ? nomCompte : null,
          GroupeSanguin = x.GroupeSanguin,
          Matricule = x.Matricule,
          ListeFormation = x.ListeFormation,
          NbOperation = x.NbOperation,
          NbOperationGlobal = opsGlobalParCompte.GetValueOrDefault(x.IdCompte is > 0 ? x.IdCompte.Value : x.Id, x.NbOperation),
          NbOperationGrade = x.NbOperationGrade > 0 ? x.NbOperationGrade : x.NbOperation,
          Nom = x.Nom,
          NbOperationGradeBloquer = x.NbOperationGradeBloquer,
          NbPointBoutique = x.IdCompte.HasValue && pointsParCompte.TryGetValue(x.IdCompte.Value, out var ptsCompte) ? ptsCompte : x.NbPointBoutique,
          NomDiscord = x.NomDiscord,
          EtatService = x.EtatService,
          DateNaissance = x.DateNaissance,
          EstNavy = x.Specialite != null ? x.Specialite.EstNavy : (x.Grade != null && x.Grade.Conserne == 1),
          DateCreation = x.DateCreation.ToString("yyyy-MM-dd"),
          DateDerniereParticipation = x.DateDerniereParticipation.HasValue ? x.DateDerniereParticipation.Value.ToString("yyyy-MM-dd") : null,
          Grade = x.Grade != null ? new GradeLegerReponse
          {
               Id = x.Grade.Id,
               Nom = x.Grade.Nom,
               NomRaccourci = x.Grade.NomRaccourci
          } : null,
          PlaneteOrigine = x.PlaneteOrigine != null ? new PlaneteOrigineLegerReponse
          {
               Id = x.PlaneteOrigine.Id,
               Nom = x.PlaneteOrigine.Nom ?? ""
          } : null,
          Specialite = x.Specialite != null ? new SpecialiteLegerReponse
          {
               Id = x.Specialite.Id,
               Nom = x.Specialite.Nom
          } : null,
          ListeMedaille = x.ListeMedaille
               .Where(y => y.Medaille != null)
               .Select(y => new MedaillePersonnageReponse
               {
                    Id = y.Medaille.Id,
                    Nom = y.Medaille.Nom,
                    UrlImage = y.Medaille.NomFichier != null ? baseUrl + Constant.CHEMIN_IMG_MEDAILLE + y.Medaille.NomFichier : "",
               }).ToArray(),
          UrlPhotoIdentite = x.NomFichierPhotoIdentite != null ? baseUrl + Constant.CHEMIN_IMG_PERSONNAGE + x.NomFichierPhotoIdentite : "",
     };

     static async Task<IResult> ListerAsync(
        HttpContext _httpContext
    )
    {
        using var db = new LiteDatabase(Constant.BDD_NOM);
          string baseUrl = _httpContext.Request.Scheme + "://" + _httpContext.Request.Host.Value + _httpContext.Request.PathBase.Value;

          var tousPersonnages = db.GetCollection<Personnage>().Query()
               .Include(x => x.Grade)
               .Include(x => x.Specialite)
               .Include(x => x.PlaneteOrigine)
               .Include(x => x.ListeMedaille.Select(y => y.Medaille))
               .ToList();

          var nomParCompte = tousPersonnages.ToDictionary(
               x => x.Id,
               x => !string.IsNullOrWhiteSpace(x.NomDiscord) ? x.NomDiscord : x.Nom
          );
          var pointsParCompte = tousPersonnages.ToDictionary(x => x.Id, x => x.NbPointBoutique);
          var mortsPartiels = db.GetCollection<PersonnageMort>().Query()
               .Select(x => new { x.IdCompte, x.NbOperation })
               .ToEnumerable()
               .Select(x => (x.IdCompte, x.NbOperation));
          var opsGlobalParCompte = CalculerOpsGlobalParCompte(tousPersonnages, mortsPartiels);

          var liste = tousPersonnages
               .Where(x => !x.EstMort)
               .Select(x => VersPersonnageReponse(x, baseUrl, nomParCompte, pointsParCompte, opsGlobalParCompte))
               .ToArray();

        return Results.Extensions.Ok(liste, PersonnageReponseContext.Default);
    }

    static async Task<IResult> ListerMortAsync()
    {
        using var db = new LiteDatabase(Constant.BDD_NOM);

        var liste = db.GetCollection<PersonnageMort>().Query()
          .Include(x => x.Campagne)
          .ToEnumerable()
          .Select(x => new PersonnageMortReponse
          {
               Id = x.Id,
               DateMort = x.DateMort,
               DateNaissance = x.DateNaissance,
               ElogeFunebre = x.ElogeFunebre,
               NbOperation = x.NbOperation,
               Nom = x.Nom,
               NomGrade = x.NomGrade,
               NomSpecialite = x.NomSpecialite,
               IdCampagne = x.Campagne != null ? x.Campagne.Id : null,
               NomCampagne = x.Campagne != null ? x.Campagne.Nom : null,
               Statut = x.Statut,
               IdCompte = x.IdCompte
          }).ToArray();

        return Results.Extensions.Ok(liste, PersonnageMortReponseContext.Default);
    }

     static async Task<IResult> ListerReserveAsync()
     {
          using var db = new LiteDatabase(Constant.BDD_NOM);

          var listeOrbatSlot = db.GetCollection<Orbat>().FindAll()
               .Where(x => x.ListeSlot.Count > 0)
               .Select(x => x.ListeSlot)
               .ToList()
               .SelectMany(x => x);

          var listePersonnage = db.GetCollection<Personnage>()
               .Include(x => x.Grade)
               .Include(x => x.Specialite)
               .FindAll()
               .Where(x => !x.EstMort);

          var listeReserve = listePersonnage.Where(x => !listeOrbatSlot.Any(y => y.Personnage?.Id == x.Id))
               .Select(x => new PersonnageReserveReponse
               {
                    Id = x.Id,
                    Nom = x.Nom,
                    Grade = x.Grade is not null ? new GradeLegerReponse
                    {
                         Id = x.Grade.Id,
                         Nom = x.Grade.Nom,
                         NomRaccourci = x.Grade.NomRaccourci
                    } : null,
                    NomSpecialite = x.Specialite?.Nom,
                    DateDerniereParticipation = x.DateDerniereParticipation?.ToString("yyyy-MM-dd") ?? null
               })
               .ToArray();

          return Results.Extensions.Ok(listeReserve, PersonnageReserveReponseContext.Default);
     }

     static IResult ListerComptesLegerAsync()
     {
          using var db = new LiteDatabase(Constant.BDD_NOM);

          var liste = db.GetCollection<Personnage>().FindAll()
               .Where(x => !x.IdCompte.HasValue && (!x.EstPnj || !string.IsNullOrWhiteSpace(x.Login)))
               .OrderBy(x => !string.IsNullOrWhiteSpace(x.NomDiscord) ? x.NomDiscord : x.Nom, StringComparer.OrdinalIgnoreCase)
               .Select(x => new CompteLegerReponse
               {
                    Id = x.Id,
                    Nom = x.Nom,
                    NomDiscord = x.NomDiscord,
                    EstMort = x.EstMort
               })
               .ToArray();

          return Results.Extensions.Ok(liste, CompteAdminReponseContext.Default);
     }

     static async Task<IResult> ListerComptesAsync(HttpContext _httpContext)
     {
          using var db = new LiteDatabase(Constant.BDD_NOM);

          string baseUrl = _httpContext.Request.Scheme + "://" + _httpContext.Request.Host.Value + _httpContext.Request.PathBase.Value;

          var tousPersonnages = db.GetCollection<Personnage>().Query()
               .Include(x => x.Grade)
               .Include(x => x.Specialite)
               .Include(x => x.PlaneteOrigine)
               .Include(x => x.DroitGroupe)
               .Include(x => x.ListeMedaille.Select(y => y.Medaille))
               .Include(x => x.ListeBoutiquePrix)
               .Include(x => x.ListeBoutiquePrix.Select(y => y.Boutique))
               .ToList();

          var tousMorts = db.GetCollection<PersonnageMort>().Query()
               .Include(x => x.Campagne)
               .ToList();

          var nomParCompte = tousPersonnages.ToDictionary(
               x => x.Id,
               x => !string.IsNullOrWhiteSpace(x.NomDiscord) ? x.NomDiscord : x.Nom
          );
          var pointsParCompte = tousPersonnages.ToDictionary(x => x.Id, x => x.NbPointBoutique);
          var opsGlobalParCompte = CalculerOpsGlobalParCompte(
               tousPersonnages,
               tousMorts.Select(m => (m.IdCompte, m.NbOperation))
          );

          var comptesPrincipaux = tousPersonnages
               .Where(x => !x.IdCompte.HasValue && (!x.EstPnj || !string.IsNullOrWhiteSpace(x.Login)))
               .OrderBy(x => !string.IsNullOrWhiteSpace(x.NomDiscord) ? x.NomDiscord : x.Nom)
               .ToList();

          var resultat = comptesPrincipaux.Select(compte =>
          {
               var persosDuCompte = tousPersonnages
                    .Where(p => !p.EstMort && (p.Id == compte.Id || p.IdCompte == compte.Id))
                    .OrderBy(p => p.Id == compte.Id ? 0 : 1)
                    .ThenBy(p => p.Nom)
                    .ToList();

               var mortsDuCompte = tousMorts
                    .Where(m => m.IdCompte == compte.Id)
                    .Select(m => new PersonnageMortReponse
                    {
                         Id = m.Id,
                         DateMort = m.DateMort,
                         DateNaissance = m.DateNaissance,
                         ElogeFunebre = m.ElogeFunebre,
                         NbOperation = m.NbOperation,
                         Nom = m.Nom,
                         NomGrade = m.NomGrade,
                         NomSpecialite = m.NomSpecialite,
                         IdCampagne = m.Campagne != null ? m.Campagne.Id : null,
                         NomCampagne = m.Campagne != null ? m.Campagne.Nom : null,
                         Statut = m.Statut,
                         IdCompte = m.IdCompte
                    }).ToArray();

               var objetsAchetes = persosDuCompte
                    .SelectMany(p => p.ListeBoutiquePrix)
                    .Where(bp => bp != null && bp.Boutique != null)
                    .GroupBy(bp => bp.Id)
                    .Select(g => g.First())
                    .GroupBy(bp => bp.Boutique.Id)
                    .Select(g =>
                    {
                         var bp = g.OrderBy(x => x.Ordre).Last();
                         return new BoutiqueReponse
                         {
                              Id = bp.Boutique.Id,
                              IdPrix = bp.Id,
                              Nom = bp.Nom,
                              Description = bp.Boutique.Description,
                              Prix = bp.Prix,
                              EstPosseder = true,
                              UrlImageObjet = bp.Boutique.NomFichier != null ? baseUrl + Constant.CHEMIN_IMG_BOUTIQUE + bp.Boutique.NomFichier : ""
                         };
                    }).ToArray();

               return new CompteAdminReponse
               {
                    Id = compte.Id,
                    Login = compte.Login,
                    NomDiscord = compte.NomDiscord,
                    NomPrincipal = compte.Nom,
                    DiscordLie = !string.IsNullOrWhiteSpace(compte.DiscordId),
                    NomDroitGroupe = compte.DroitGroupe?.Nom,
                    NbPointBoutique = compte.NbPointBoutique,
                    PersonnagesVivants = persosDuCompte.Select(x => VersPersonnageReponse(x, baseUrl, nomParCompte, pointsParCompte, opsGlobalParCompte)).ToArray(),
                    PersonnagesMorts = mortsDuCompte,
                    ObjetsAchetes = objetsAchetes
               };
          }).ToArray();

          return Results.Extensions.Ok(resultat, CompteAdminReponseContext.Default);
     }

    static async Task<IResult> AjouterAsync(
         [FromServices] IMemoryCache _cache,
         [FromServices] IMdpService _mdpServ,
        [FromBody] PersonnageRequete _requete
    )
    {
          if (_requete.NbPointBoutique < 0)
               return Results.BadRequest("Le nombre de point boutique ne peut pas être négatif");

          if(!string.IsNullOrWhiteSpace(_requete.Login))
          {
               if (string.IsNullOrWhiteSpace(_requete.Mdp))
                    return Results.BadRequest("Le login ne peut pas être vide");

               if (_requete.Mdp.Length < 8)
                    return Results.BadRequest("Le mot de passe doit contenir au moins 8 caractères");
          }

          using var db = new LiteDatabase(Constant.BDD_NOM);

          var personnageCol = db.GetCollection<Personnage>();

          if (!string.IsNullOrWhiteSpace(_requete.Login) && personnageCol.Exists(x => x.Login == _requete.Login))
               return Results.BadRequest("Le login existe déjà");

          int? idCompte = _requete.IdCompte is > 0 ? _requete.IdCompte : null;
          if (idCompte.HasValue && !personnageCol.Exists(x => x.Id == idCompte.Value))
               return Results.BadRequest("Le compte propriétaire n'existe pas");

          string? mdpHash = _requete.Mdp is not null ? _mdpServ.Hasher(_requete.Mdp) : null;

          var personnage = new Personnage
          {
               Login = _requete.Login,
               Mdp = mdpHash,
               IdCompte = idCompte,
               EstPnj = _requete.EstPnj,
               Matricule = _requete.Matricule.XSS(),
               Nom = _requete.Nom.XSS(),
               NomDiscord = _requete.NomDiscord.XSS(),
               EtatService = _requete.EtatService?.XSS(),
               GroupeSanguin = _requete.GroupeSanguin.XSS(),
               NbPointBoutique = _requete.NbPointBoutique,
               DateNaissance = _requete.DateNaissance.XSS(),
               DateCreation = DateTime.Now,
               EstFormateur = _requete.EstFormateur,
               EstFormateurSpecialite = _requete.EstFormateurSpecialite,
               FormationFaite = _requete.FormationFaite,
               DroitGroupe = null
          };

          if(_requete.FormationFaite)
          {
               personnage.FormationFaite = true;
               personnage.DateDerniereParticipation = DateTime.Now;
          }

          if (_requete.IdSpecialite is not null)
               personnage.Specialite = db.GetCollection<Specialite>().FindById(_requete.IdSpecialite);

          personnage.Grade = db.GetCollection<Grade>().FindById(_requete.IdGrade);
          personnage.PlaneteOrigine = db.GetCollection<PlaneteOrigine>().FindById(_requete.IdPlaneteOrigine);

          var id = personnageCol.Insert(personnage).AsInt32;

          _cache.Remove("listePartiellePersonnage");

          return Results.Created("", id);
    }

    static async Task<IResult> AjouterMonPersonnageAsync(
          HttpContext _httpContext,
          [FromBody] MonPersonnageRequete _requete
    )
    {
          if (string.IsNullOrWhiteSpace(_requete.Nom) || _requete.Nom.Length > 100)
               return Results.BadRequest("Le nom RP est obligatoire (100 caractères max).");

          if (string.IsNullOrWhiteSpace(_requete.Matricule) || _requete.Matricule.Length > 40)
               return Results.BadRequest("Le matricule est obligatoire (40 caractères max).");

          if (string.IsNullOrWhiteSpace(_requete.GroupeSanguin) || _requete.GroupeSanguin.Length > 5)
               return Results.BadRequest("Le groupe sanguin est obligatoire (5 caractères max).");

          if (string.IsNullOrWhiteSpace(_requete.DateNaissance))
               return Results.BadRequest("La date de naissance est obligatoire.");

          using var db = new LiteDatabase(Constant.BDD_NOM);
          var persoCol = db.GetCollection<Personnage>();

          int idAppelant = _httpContext.RecupererIdPersonnage();
          var appelant = persoCol.FindById(idAppelant);
          if (appelant is null)
               return Results.NotFound("Compte introuvable.");

          int idCompte = appelant.IdCompte is > 0 ? appelant.IdCompte.Value : appelant.Id;
          var comptePrincipal = appelant.Id == idCompte ? appelant : (persoCol.FindById(idCompte) ?? appelant);

          var planete = db.GetCollection<PlaneteOrigine>().FindById(_requete.IdPlaneteOrigine);
          if (planete is null)
               return Results.BadRequest("La planète d'origine n'existe pas.");

          var specialite = db.GetCollection<Specialite>().FindById(_requete.IdSpecialite);
          if (specialite is null)
               return Results.BadRequest("La spécialité n'existe pas.");

          int corps = specialite.EstNavy ? 1 : 2;
          var gradeDepart = db.GetCollection<Grade>().Query()
               .Where(x => x.Conserne == corps && !x.EstHonorifique && !x.CandidatureRequise)
               .OrderBy(x => x.Ordre)
               .FirstOrDefault();

          var nouveau = new Personnage
          {
               IdCompte = idCompte,
               NomDiscord = comptePrincipal.NomDiscord,
               Nom = _requete.Nom.XSS(),
               Matricule = _requete.Matricule.XSS(),
               GroupeSanguin = _requete.GroupeSanguin.XSS(),
               DateNaissance = _requete.DateNaissance.XSS(),
               EtatService = string.IsNullOrWhiteSpace(_requete.EtatService) ? null : _requete.EtatService.XSS(),
               PlaneteOrigine = planete,
               Specialite = specialite,
               Grade = gradeDepart,
               DateCreation = DateTime.Now,
               NbPointBoutique = 0,
               NbOperation = 0,
               NbOperationGrade = 0,
               NbOperationGradeBloquer = 0,
               EstFormateur = false,
               EstFormateurSpecialite = false,
               FormationFaite = false,
               EstPnj = false,
               EstMort = false,
               Valider = false,
               DroitGroupe = null
          };

          int id = persoCol.Insert(nouveau).AsInt32;

          back.Services.LogAuditService.Enregistrer(
               db,
               _httpContext,
               "Personnel",
               "Création personnage joueur",
               $"Nouveau personnage « {nouveau.Nom} » (#{id}) créé sur le compte de {comptePrincipal.NomDiscord} (en attente de validation).",
               "Info",
               comptePrincipal.Nom
          );

          return Results.Created("", id);
    }

    static async Task<IResult> AjouterMortAsync([FromBody] PersonnageMort2Requete _requete)
    {
          using var db = new LiteDatabase(Constant.BDD_NOM);

          var nomGrade = db.GetCollection<Grade>().Query().Where(x => x.Id == _requete.IdGrade).FirstOrDefault()?.Nom;

          if (nomGrade is null)
               return Results.NotFound("Le grade n'existe pas");

          var nomSpecialite = db.GetCollection<Specialite>().Query().Where(x => x.Id == _requete.IdSpecialite).FirstOrDefault()?.Nom;

          if (nomSpecialite is null)
               return Results.NotFound("La spécialité n'existe pas");

          if (_requete.IdCampagne <= 0 || !db.GetCollection<Campagne>().Exists(x => x.Id == _requete.IdCampagne))
               return Results.NotFound("La campagne n'existe pas");

          db.GetCollection<PersonnageMort>().Insert(new PersonnageMort
          {
               DateMort = _requete.DateMort.XSS(),
               DateNaissance = _requete.DateNaissance.XSS(),
               ElogeFunebre = string.IsNullOrWhiteSpace(_requete.ElogeFunebre) ? null : _requete.ElogeFunebre.XSS(),
               NbOperation = _requete.NbOperation,
               Nom = _requete.Nom.XSS(),
               NomGrade = nomGrade,
               NomSpecialite = nomSpecialite,
               Campagne = new Campagne { Id = _requete.IdCampagne },
               Statut = _requete.Statut,
               IdCompte = _requete.IdCompte is > 0 ? _requete.IdCompte : null
          });

          return Results.Created();
    }

    static async Task<IResult> ModifierAsync(
          HttpContext _httpContext,
          [FromServices] IMemoryCache _cache,
          [FromRoute(Name = "idPersonnage")] int _idPersonnage,
          [FromBody] PersonnageModifierRequete _requete
    )
    {
          if (_requete.NbPointBoutique < 0)
               return Results.BadRequest("Le nombre de point boutique ne peut pas être négatif");

          if (_requete.NbOperationGradeBloquer < 0)
               return Results.BadRequest("Le nombre d'opérations de blocage ne peut pas être négatif");

          using var db = new LiteDatabase(Constant.BDD_NOM);

          var col = db.GetCollection<Personnage>();

          var personnageBdd = col.FindById(_idPersonnage);

          if (personnageBdd is null)
               return Results.NotFound("Le personnage n'existe pas");

          personnageBdd.Matricule = _requete.Matricule.XSS();
          personnageBdd.EtatService = _requete.EtatService?.XSS();
          personnageBdd.GroupeSanguin = _requete.GroupeSanguin.XSS();
          personnageBdd.ListeFormation = [.. _requete.ListeFormation.Select(x => x.XSS())];
          int ancienNbOp = personnageBdd.NbOperation;
          int baseOpGrade = personnageBdd.NbOperationGrade > 0 ? personnageBdd.NbOperationGrade : ancienNbOp;
          personnageBdd.NbOperation = Math.Max(0, _requete.NbOperation);
          personnageBdd.NbOperationGrade = Math.Max(0, baseOpGrade + (personnageBdd.NbOperation - ancienNbOp));

          int ancienBlocage = personnageBdd.NbOperationGradeBloquer;
          personnageBdd.NbOperationGradeBloquer = _requete.NbOperationGradeBloquer;
          personnageBdd.EstFormateur = _requete.EstFormateur;
          personnageBdd.EstFormateurSpecialite = _requete.EstFormateurSpecialite;
          personnageBdd.FormationFaite = _requete.FormationFaite;
          personnageBdd.EstPnj = _requete.EstPnj;
          personnageBdd.IdCompte = (_requete.IdCompte is > 0 && _requete.IdCompte != _idPersonnage) ? _requete.IdCompte : null;
          if (personnageBdd.IdCompte.HasValue)
          {
               var comptePrincipal = col.FindById(personnageBdd.IdCompte.Value);
               if (comptePrincipal is not null)
               {
                    comptePrincipal.NbPointBoutique = _requete.NbPointBoutique;
                    col.Update(comptePrincipal);
               }
          }
          else
          {
               personnageBdd.NbPointBoutique = _requete.NbPointBoutique;
          }
          personnageBdd.DateDerniereParticipation = personnageBdd.DateDerniereParticipation;
          personnageBdd.NomFichierPhotoIdentite = personnageBdd.NomFichierPhotoIdentite;
          personnageBdd.DateNaissance = _requete.DateNaissance.XSS();
          personnageBdd.Valider = true;

          personnageBdd.Grade = db.GetCollection<Grade>().FindById(_requete.IdGrade);
          personnageBdd.PlaneteOrigine = db.GetCollection<PlaneteOrigine>().FindById(_requete.IdPlaneteOrigine);

          if (
               (personnageBdd.Nom != _requete.Nom) ||
               (personnageBdd.NomDiscord != _requete.NomDiscord)
          )
          {
               _cache.Remove("listePartiellePersonnage");
          }

          personnageBdd.Nom = _requete.Nom.XSS();
          personnageBdd.NomDiscord = _requete.NomDiscord.XSS();

          if (_requete.IdSpecialite is not null)
               personnageBdd.Specialite = db.GetCollection<Specialite>().FindById(_requete.IdSpecialite);

          if (_requete.NbOperation > personnageBdd.NbOperation)
               personnageBdd.DateDerniereParticipation = DateTime.UtcNow;

          var ok = col.Update(personnageBdd);

          if (ok && ancienBlocage != personnageBdd.NbOperationGradeBloquer)
          {
               back.Services.LogAuditService.Enregistrer(
                    db,
                    _httpContext,
                    "Discipline",
                    "Modification blocage de grade",
                    $"Personnage « {personnageBdd.Nom} » (#{_idPersonnage}) : {ancienBlocage} -> {personnageBdd.NbOperationGradeBloquer} opération(s) bloquée(s).",
                    "Important"
               );
          }

          return ok ? Results.NoContent() : Results.NotFound();
    }

    static async Task<IResult> MortAsync(
          HttpContext _httpContext,
          [FromRoute(Name = "idPersonnage")] int _idPersonnage,
          [FromBody] PersonnageMortRequete _requete
    )
    {
          if (_idPersonnage <= 0)
               return Results.NotFound("Le personnage n'existe pas");

        using var db = new LiteDatabase(Constant.BDD_NOM);

        var persoCol = db.GetCollection<Personnage>();
        var personnage = persoCol
          .Include(x => x.Grade)
          .Include(x => x.Specialite)
          .Include(x => x.ListeBoutiquePrix)
          .FindById(_idPersonnage);

        if (personnage is null)
            return Results.NotFound("Le personnage n'existe pas");

        if (personnage.EstMort)
            return Results.BadRequest("Ce personnage est déjà déclaré mort ou disparu");

        if (_requete.IdCampagne <= 0 || !db.GetCollection<Campagne>().Exists(x => x.Id == _requete.IdCampagne))
            return Results.NotFound("La campagne n'existe pas");

          int idCompteProprietaire = personnage.IdCompte is > 0 ? personnage.IdCompte.Value : personnage.Id;

          var idPersonnageMort = db.GetCollection<PersonnageMort>().Insert(new PersonnageMort
          {
              Nom = personnage.Nom,
              NomSpecialite = personnage.Specialite?.Nom,
              NomGrade = personnage.Grade?.Nom,
              DateNaissance = personnage.DateNaissance,
              DateMort = _requete.DateMort.XSS(),
              NbOperation = personnage.NbOperation,
              ElogeFunebre = string.IsNullOrWhiteSpace(_requete.ElogeFunebre) ? null : _requete.ElogeFunebre.XSS(),
              Campagne = new Campagne { Id = _requete.IdCampagne },
              Statut = _requete.Statut,
              IdCompte = idCompteProprietaire
          }).AsInt32;

          if (_requete.SansRemplacement)
          {
               // Personnage secondaire : transférer ses éventuels achats boutique vers le compte principal puis supprimer
               if (personnage.IdCompte.HasValue)
               {
                    var comptePrincipal = persoCol.Include(x => x.ListeBoutiquePrix).FindById(personnage.IdCompte.Value);
                    if (comptePrincipal is not null && personnage.ListeBoutiquePrix.Count > 0)
                    {
                         var idsExistants = comptePrincipal.ListeBoutiquePrix.Select(bp => bp.Id).ToHashSet();
                         foreach (var bp in personnage.ListeBoutiquePrix.Where(bp => !idsExistants.Contains(bp.Id)))
                              comptePrincipal.ListeBoutiquePrix.Add(bp);
                         persoCol.Update(comptePrincipal);
                    }

                    if (!string.IsNullOrWhiteSpace(personnage.NomFichierPhotoIdentite))
                    {
                         var cheminPhoto = Path.Join(Environment.CurrentDirectory, Constant.CHEMIN_IMG_PERSONNAGE + Path.GetFileName(personnage.NomFichierPhotoIdentite));
                         if (File.Exists(cheminPhoto))
                              File.Delete(cheminPhoto);
                    }

                    persoCol.Delete(_idPersonnage);
               }
               else
               {
                    // Compte principal : conserver l'accès connexion, Discord, droits, crédits et achats boutique
                    personnage.EstMort = true;
                    persoCol.Update(personnage);
               }

               back.Services.LogAuditService.Enregistrer(
                    db,
                    _httpContext,
                    "Cimetière",
                    $"Déclaration {(_requete.Statut == Enums.EStatutDisparition.MIA ? "M.I.A" : "K.I.A")} (sans remplacement)",
                    $"Personnage #{_idPersonnage} ({personnage.Nom}) déclaré mort/disparu sans remplacement.",
                    "Critique"
               );

               return Results.NoContent();
          }

          if (string.IsNullOrWhiteSpace(_requete.Nom)
              || string.IsNullOrWhiteSpace(_requete.DateNaissance)
              || string.IsNullOrWhiteSpace(_requete.GroupeSanguin)
              || !_requete.IdPlaneteOrigine.HasValue
              || _requete.IdPlaneteOrigine.Value <= 0
              || !_requete.IdSpecialite.HasValue)
          {
               db.GetCollection<PersonnageMort>().Delete(idPersonnageMort);
               return Results.BadRequest("Informations du personnage de remplacement incomplètes");
          }

        personnage.DateNaissance = _requete.DateNaissance.XSS();
        personnage.Nom = _requete.Nom.XSS();
        personnage.EstFormateur = _requete.EstFormateur;
        personnage.EstFormateurSpecialite = _requete.EstFormateurSpecialite;
        personnage.GroupeSanguin = _requete.GroupeSanguin.XSS();
        personnage.EtatService = string.IsNullOrWhiteSpace(personnage.EtatService) ? null : personnage.EtatService.XSS();
        personnage.IdGradeAvantMort = personnage.Grade?.Id;
        
        var planeteOrigine = db.GetCollection<PlaneteOrigine>().FindById(_requete.IdPlaneteOrigine.Value);

        if (planeteOrigine is null)
        {
          db.GetCollection<PersonnageMort>().Delete(idPersonnageMort);
          return Results.NotFound("La planete n'existe pas");
        }

        personnage.PlaneteOrigine = new() { Id = _requete.IdPlaneteOrigine.Value };

        var ordre = personnage.Grade?.Ordre ?? 1;
        int? corps = personnage.Grade?.Conserne;
        var gradeQuery = db.GetCollection<Grade>().Query()
          .Where(x => x.Ordre <= ordre);

        if (corps.HasValue)
          gradeQuery = gradeQuery.Where(x => x.Conserne == corps.Value);

        var gradePrecedent = gradeQuery
          .OrderByDescending(x => x.Ordre)
          .Limit(2)
          .ToList();

        if (gradePrecedent is null || gradePrecedent.Count is 0)
        {
             db.GetCollection<PersonnageMort>().Delete(idPersonnageMort);
             return Results.BadRequest("Aucun grade trouvé");
        }

          personnage.Grade = new() { Id = gradePrecedent[^1].Id };
          personnage.NbOperationGradeBloquer = personnage.Specialite?.Id != _requete.IdSpecialite.Value ? 5 : 1;

          db.GetCollection<Personnage>().Update(personnage);
          back.Services.LogAuditService.Enregistrer(
               db,
               _httpContext,
               "Cimetière",
               $"Déclaration {(_requete.Statut == Enums.EStatutDisparition.MIA ? "M.I.A" : "K.I.A")}",
               $"Personnage #{_idPersonnage} ({personnage.Nom}) déclaré mort/disparu.",
               "Critique"
          );
          
        return Results.NoContent();
    }

     static async Task<IResult> ModifierMortAsync(
          [FromRoute(Name = "idPersonnageMort")] int _idPersonnageMort,
          [FromBody] PersonnageMortModifierRequete _requete
     )
     {
          using var db = new LiteDatabase(Constant.BDD_NOM);

          var col = db.GetCollection<PersonnageMort>();
          var mort = col.FindById(_idPersonnageMort);

          if (mort is null)
               return Results.NotFound("Le défund n'existe pas");

          if (_requete.IdCampagne <= 0 || !db.GetCollection<Campagne>().Exists(x => x.Id == _requete.IdCampagne))
               return Results.NotFound("La campagne n'existe pas");

          mort.DateMort = _requete.DateMort.XSS();
          mort.DateNaissance = _requete.DateNaissance.XSS();
          mort.ElogeFunebre = string.IsNullOrWhiteSpace(_requete.ElogeFunebre) ? null : _requete.ElogeFunebre.XSS();
          mort.NbOperation = _requete.NbOperation;
          mort.Nom = _requete.Nom.XSS();
          mort.Campagne = new Campagne { Id = _requete.IdCampagne };
          mort.Statut = _requete.Statut;
          mort.IdCompte = _requete.IdCompte is > 0 ? _requete.IdCompte : null;

          col.Update(mort);

          return Results.NoContent();
     }

    static async Task<IResult> ModifierPointAsync(
          HttpContext _httpContext,
          [FromServices] IMemoryCache _cache,
          [FromBody] int[] _listeIdPersonnage
     )
     {
          if (_listeIdPersonnage.Length is 0)
               return Results.BadRequest("Aucun personnage");

          using var db = new LiteDatabase(Constant.BDD_NOM);

          var personnageCol = db.GetCollection<Personnage>();

          var listeBsonIdPersonnage = _listeIdPersonnage.Select(x => new BsonValue(x)).ToArray();

          var listeGrade = db.GetCollection<Grade>().Query()
               .Where(x => x.NbOperationRequis > 0 && !x.EstHonorifique && !x.CandidatureRequise)
               .OrderBy(x => x.Ordre)
               .ToList();

          var listePersonnage = personnageCol.Query()
               .Include(x => x.Grade)
               .Where(Query.In("_id", listeBsonIdPersonnage))
               .ToArray();

          if (listePersonnage.Length is 0)
               return Results.BadRequest("Aucun personnage");

          var pointsParCompte = new Dictionary<int, int>();

          foreach (var element in listePersonnage)
          {
               // Rétrocompatibilité LiteDB : initialise NbOperationGrade pour les anciens personnages
               if (element.NbOperationGrade == 0 && element.NbOperation > 0)
                    element.NbOperationGrade = element.NbOperation;

               element.DateDerniereParticipation = DateTime.UtcNow;
               element.NbOperation++;

               if (element.NbOperationGradeBloquer > 0)
               {
                    element.NbOperationGradeBloquer--;

                    // Tant que le grade est bloqué, NbOperationGrade reste gelé :
                    // pas d'accumulation ni de "fast grade" au déblocage !
                    if (element.NbOperationGradeBloquer is 0 && element.IdGradeAvantMort.HasValue)
                    {
                         element.Grade = new() { Id = element.IdGradeAvantMort.Value };
                         element.IdGradeAvantMort = null;
                    }

                    continue;
               }

               element.NbOperationGrade++;

               int idCompte = element.IdCompte is > 0 ? element.IdCompte.Value : element.Id;

               if(element.Grade is not null)
               {
                    pointsParCompte[idCompte] = pointsParCompte.GetValueOrDefault(idCompte) + element.Grade.NbPointBoutiqueGagnerParOperation;

                    // passe si le grade actuel est un grade qui ne peut pas être atteind par le nombre d'opération requise
                    if (element.Grade.EstHonorifique || element.Grade.CandidatureRequise)
                         continue;
                    
                    var prochainGrade = listeGrade.FirstOrDefault(x =>
                         x.NbOperationRequis == element.NbOperationGrade
                         && x.Conserne == element.Grade.Conserne
                         && x.Ordre > element.Grade.Ordre
                    );

                    if(prochainGrade is not null)
                         element.Grade = prochainGrade;
               }
               else
                    pointsParCompte[idCompte] = pointsParCompte.GetValueOrDefault(idCompte) + 1;
          }

          var parId = listePersonnage.ToDictionary(x => x.Id);
          var comptesExternesAMettreAJour = new List<Personnage>();

          foreach (var (idCompte, points) in pointsParCompte)
          {
               if (parId.TryGetValue(idCompte, out var persoDansListe))
               {
                    persoDansListe.NbPointBoutique += points;
               }
               else
               {
                    var compte = personnageCol.FindById(idCompte);
                    if (compte is not null)
                    {
                         compte.NbPointBoutique += points;
                         comptesExternesAMettreAJour.Add(compte);
                    }
               }
          }

          personnageCol.Update(listePersonnage);
          if (comptesExternesAMettreAJour.Count > 0)
               personnageCol.Update(comptesExternesAMettreAJour);

          var nomAuteur = personnageCol.Query().Where(x => x.Id == _httpContext.RecupererIdPersonnage()).Select(x => x.Nom).First();

          db.GetCollection<HistoriqueRapportOperation>().Insert(new HistoriqueRapportOperation
          {
               ListePersonnage = [..listePersonnage.Select(x => x.Nom)],
               NomAuteur = nomAuteur,
               DateCreation = DateTime.UtcNow
          });

        _cache.Remove("listePartiellePersonnage");

          return Results.NoContent();
     }

    static async Task<IResult> SupprimerAsync(
        HttpContext _httpContext,
        [FromServices] IMemoryCache _cache,
        [FromRoute(Name = "idPersonnage")] int _idPersonnage
    )
    {
          using var db = new LiteDatabase(Constant.BDD_NOM);

          var col = db.GetCollection<Personnage>();
          var personnage = col.FindById(_idPersonnage);

          if (personnage is null)
               return Results.NotFound("Le personnage n'existe pas");

          if (personnage.NomFichierPhotoIdentite is not null)
               File.Delete(Path.Join(Environment.CurrentDirectory, Constant.CHEMIN_IMG_PERSONNAGE + personnage.NomFichierPhotoIdentite));

          if (personnage.PersonnageSecondaire is not null)
          {
               var nomFichier = db.GetCollection<PersonnageSecondaire>().Query()
                    .Where(x => x.Id == personnage.PersonnageSecondaire.Id)
                    .Select(x => x.NomFichierPhotoIdentite)
                    .FirstOrDefault();

               if(nomFichier is not null)
                    File.Delete(Path.Join(Environment.CurrentDirectory, Constant.CHEMIN_IMG_PERSONNAGE + nomFichier));

               db.GetCollection<PersonnageSecondaire>().Delete(personnage.PersonnageSecondaire.Id);
          }

          var listeBoutiquePrix = db.GetCollection<BoutiquePrix>()
               .Query()
               .Where(x => x.ListePersonnage.Select(y => y.Id).Any(y => y == _idPersonnage))
               .ToArray();

          foreach (var element in listeBoutiquePrix)
               element.ListePersonnage.RemoveAll(x => x.Id == _idPersonnage);

          db.GetCollection<BoutiquePrix>().Update(listeBoutiquePrix);
          col.Delete(_idPersonnage);
          back.Services.LogAuditService.Enregistrer(
               db,
               _httpContext,
               "Personnel",
               "Suppression personnage",
               $"Personnage « {personnage.Nom} » (#{_idPersonnage}) supprimé définitivement.",
               "Critique"
          );

          _cache.Remove("listePartiellePersonnage");

          return Results.NoContent();
    }

    static async Task<IResult> SupprimerMortAsync(
     [FromRoute(Name = "idPersonnageMort")] int _idPersonnageMort
    )
    {
        if (_idPersonnageMort <= 0)
            return Results.NotFound("La tombe n'existe pas");

        using var db = new LiteDatabase(Constant.BDD_NOM);

        var ok = db.GetCollection<PersonnageMort>().Delete(_idPersonnageMort);

        return ok ? Results.NoContent() : Results.NotFound("La tombe n'existe pas");
    }

     static async Task<IResult> ModifierEtatServiceAsync(
          HttpContext _httpContext,
          [FromBody] EtatServiceRequete _requete
     )
     {
          int idConnecte = _httpContext.RecupererIdPersonnage();
          int idCible = _requete.IdPersonnage is > 0 ? _requete.IdPersonnage.Value : idConnecte;

          using var db = new LiteDatabase(Constant.BDD_NOM);

          var personnage = db.GetCollection<Personnage>().FindById(idCible);

          if (personnage is null)
               return Results.NotFound("Personnage n'existe pas");

          if (personnage.Id != idConnecte && personnage.IdCompte != idConnecte)
               return Results.Forbid();

          personnage.EtatService = string.IsNullOrWhiteSpace(_requete.EtatService) ? null : _requete.EtatService.XSS();
          db.GetCollection<Personnage>().Update(personnage);

          return Results.NoContent();
     }

     static async Task<IResult> SupprimerMedailleAsync(
          [FromBody] SupprimerMedaillePersonnageRequete _requete 
     )
     {
          if (_requete.IdMedaille <= 0 || _requete.IdPersonnage <= 0)
               return Results.NotFound("Médaille ou personnage n'existe pas");

          using var db = new LiteDatabase(Constant.BDD_NOM);

          var personnage = db.GetCollection<Personnage>().FindById(_requete.IdPersonnage);

          if (personnage is null)
               return Results.NotFound("Personnage n'existe pas");

          var nb = personnage.ListeMedaille.RemoveAll(x => x.Medaille.Id == _requete.IdMedaille);

          if (nb is 0)
               return Results.NoContent();

          var nbPointMedaille = db.GetCollection<Medaille>().Query().Where(x => x.Id == _requete.IdMedaille)
               .Select(x => x.NbPoint)
               .FirstOrDefault();

          var persoCol = db.GetCollection<Personnage>();
          if (personnage.IdCompte is > 0)
          {
               var comptePrincipal = persoCol.FindById(personnage.IdCompte.Value);
               if (comptePrincipal is not null)
               {
                    comptePrincipal.NbPointBoutique = Math.Max(0, comptePrincipal.NbPointBoutique - nbPointMedaille);
                    persoCol.Update(comptePrincipal);
               }
          }
          else
          {
               personnage.NbPointBoutique = Math.Max(0, personnage.NbPointBoutique - nbPointMedaille);
          }

          persoCol.Update(personnage);

          return Results.NoContent();
     }

}

public sealed record EtatServiceRequete(string? EtatService, int? IdPersonnage = null);
