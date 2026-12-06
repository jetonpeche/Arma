using back.Extensions;
using back.Models;
using back.ModelsExport;
using back.ModelsImport;
using LiteDB;
using Microsoft.AspNetCore.Mvc;

namespace back.Routes;

public static class DroitGroupeRoute
{
     public static RouteGroupBuilder AjouterRouteDroitGroupe(this RouteGroupBuilder builder)
     {
          builder.MapGet("lister", ListerAsync)
               .WithDescription("Lister les droits")
               .Produces<DroitGroupeReponse[]>();

          builder.MapGet("lister-personnage", ListerPersonnageAsync)
               .WithDescription("Lister les personnages avec son id droit")
               .Produces<PersonnageDroitGroupeReponse[]>();

          builder.MapPost("ajouter", AjouterAsync)
               .WithDescription("Ajouter un nouveau droit")
               .ProducesBadRequest()
               .ProducesCreated<int>();

          builder.MapPut("modifier/{idDroitGroupe:int}", ModifierAsync)
               .WithDescription("Modifier un groupe de droit")
               .ProducesNotFound()
               .ProducesBadRequest()
               .ProducesNoContent();

          builder.MapPatch("modifier-defaut/{idDroitGroupe:int}", ModifierDefautAsync)
               .WithDescription("Modifier le groupe de droit par defaut")
               .ProducesNotFound()
               .ProducesBadRequest()
               .ProducesNoContent();

          builder.MapPut("modifier-droit-personnage", ModifierPersonnageAsync)
               .WithDescription("Modifier le groupe de droit de personnage(s)")
               .ProducesNotFound()
               .ProducesBadRequest()
               .ProducesNoContent();

          builder.MapDelete("supprimer/{idDroitGroupe:int}", SupprimerAsync)
               .WithDescription("Supprimer un groupe de droit")
               .ProducesNotFound()
               .ProducesNoContent();

          return builder;
     }

     async static Task<IResult> ListerAsync()
     {
          using var db = new LiteDatabase(Constant.BDD_NOM);

          var liste = db.GetCollection<DroitGroupe>().Query()
               .OrderBy(x => x.Nom)
               .ToEnumerable()
               .Select(x => x.VersReponse(trierRoutes: true))
               .ToArray();

          return Results.Extensions.Ok(liste, DroitProgrammerReponseContext.Default);
     }

     async static Task<IResult> ListerPersonnageAsync()
     {
          using var db = new LiteDatabase(Constant.BDD_NOM);

          var liste = db.GetCollection<Personnage>().Query()
               .Include(x => x.DroitGroupe)
               .OrderBy(x => x.Nom)
               .ToEnumerable()
               .Where(x => !x.IdCompte.HasValue && (!x.EstPnj || !string.IsNullOrWhiteSpace(x.Login)))
               .Select(x => new PersonnageDroitGroupeReponse
               {
                    Id = x.Id,
                    Nom = !string.IsNullOrWhiteSpace(x.NomDiscord) ? $"{x.NomDiscord} ({x.Nom})" : x.Nom,
                    IdDroitGroupe = x.DroitGroupe != null ? x.DroitGroupe.Id : null
               })
               .ToArray();

          return Results.Extensions.Ok(liste, PersonnageDroitGroupeReponseContext.Default);
     }

     async static Task<IResult> AjouterAsync(
          HttpContext _httpContext,
          [FromBody] DroitGroupeRequete _requete
     )
     {
          if (string.IsNullOrWhiteSpace(_requete.Nom))
               return Results.BadRequest("Le nom ne peut pas être vide");

          var droitGroupe = _requete.VersModele();

          using var db = new LiteDatabase(Constant.BDD_NOM);

          int id = db.GetCollection<DroitGroupe>().Insert(droitGroupe);

          if(_requete.EstDefaut)
               db.GetCollection<DroitGroupe>().UpdateMany(_ => new() { EstDefaut = false }, x => x.Id != id);

          back.Services.LogAuditService.Enregistrer(
               db,
               _httpContext,
               "Habilitations",
               "Création groupe d'habilitation",
               $"Groupe « {droitGroupe.Nom} » (#{id}) créé.",
               "Critique"
          );

          return Results.Created("", id);
     }

     async static Task<IResult> ModifierAsync(
          HttpContext _httpContext,
          [FromRoute(Name = "idDroitGroupe")] int _idDroitGroupe,
          [FromBody] DroitGroupeRequete _requete
     )
     {
          if (_idDroitGroupe <= 0)
               return Results.NotFound("Le groupe de droit n'existe pas");

          if (string.IsNullOrWhiteSpace(_requete.Nom))
               return Results.BadRequest("Le nom ne peut pas être vide");

          using var db = new LiteDatabase(Constant.BDD_NOM);

          var droitGroupe = _requete.VersModele(_idDroitGroupe);

          var ok = db.GetCollection<DroitGroupe>().Update(droitGroupe);

          if(_requete.EstDefaut)
               db.GetCollection<DroitGroupe>().UpdateMany(_ => new() { EstDefaut = false }, x => x.Id != _idDroitGroupe);

          if (ok)
        {
            back.Services.LogAuditService.Enregistrer(
                    db,
                    _httpContext,
                    "Habilitations",
                    "Modification groupe d'habilitation",
                    $"Groupe « {droitGroupe.Nom} » (#{_idDroitGroupe}) modifié.",
                    "Critique"
               );
        }

        return ok ? Results.NoContent() : Results.NotFound("Le groupe de droit n'existe pas");
     }

     async static Task<IResult> ModifierDefautAsync(
          [FromRoute(Name = "idDroitGroupe")] int _idDroitGroupe
     )
     {
          if (_idDroitGroupe <= 0)
               return Results.NotFound("Le groupe de droit n'existe pas");

          using var db = new LiteDatabase(Constant.BDD_NOM);

          var droitGroupeCol = db.GetCollection<DroitGroupe>();

          if (droitGroupeCol.Exists(x => x.Id == _idDroitGroupe))
          {
               droitGroupeCol.UpdateMany(_ => new() { EstDefaut = false }, x => x.Id != _idDroitGroupe);
               droitGroupeCol.UpdateMany(_ => new() { EstDefaut = true }, x => x.Id == _idDroitGroupe);

               return Results.NoContent();
          }

          return Results.NotFound("Le groupe de droit n'existe pas");
     }

     async static Task<IResult> ModifierPersonnageAsync(
          HttpContext _httpContext,
          [FromBody] DroitGroupePersonnageRequete[] _requete
     )
     {
          if(_requete.Length is 0)
               return Results.BadRequest("Aucun droit personnage à modifier");

          using var db = new LiteDatabase(Constant.BDD_NOM);

          var listeIdPersonnage = _requete.Select(x => x.IdPersonnage);
          var dictIdPersonnageIdDroitGroupe = _requete.ToDictionary(x => x.IdPersonnage, x => x.IdDroitGroupe);

          var listeIdDroitGroupe = db.GetCollection<DroitGroupe>().Query().Select(x => x.Id).ToEnumerable().ToHashSet();
          var listePersonnage = db.GetCollection<Personnage>().Query().Where(x => listeIdPersonnage.Contains(x.Id)).ToList();

          if (listePersonnage.Count is 0)
               return Results.NotFound("Aucun personnage existe");

          foreach (var element in listePersonnage)
          {
               var idDroitGroupe = dictIdPersonnageIdDroitGroupe[element.Id];
               if (idDroitGroupe.HasValue && !listeIdDroitGroupe.Contains(idDroitGroupe.Value))
                    return Results.BadRequest("Un groupe de droit spécifié n'existe pas");

               element.DroitGroupe = idDroitGroupe.HasValue ? new DroitGroupe { Id = idDroitGroupe.Value } : null;
          }

          db.GetCollection<Personnage>().Update(listePersonnage);
          back.Services.LogAuditService.Enregistrer(
               db,
               _httpContext,
               "Habilitations",
               "Affectation des droits personnage",
               $"{listePersonnage.Count} personnage(s) mis à jour.",
               "Critique"
          );

          return Results.NoContent();
     }

     async static Task<IResult> SupprimerAsync(
          HttpContext _httpContext,
          [FromRoute(Name = "idDroitGroupe")] int _idDroitGroupe
     )
     {
          if (_idDroitGroupe <= 0)
               return Results.NotFound("Le groupe de droit n'existe pas");

          using var db = new LiteDatabase(Constant.BDD_NOM);

          var ok = db.GetCollection<DroitGroupe>().Delete(_idDroitGroupe);

          if(ok)
          {
               db.GetCollection<Personnage>().UpdateMany(_ => new Personnage { DroitGroupe = null }, x => x.DroitGroupe != null && x.DroitGroupe.Id == _idDroitGroupe);
               back.Services.LogAuditService.Enregistrer(
                    db,
                    _httpContext,
                    "Habilitations",
                    "Suppression groupe d'habilitation",
                    $"Groupe #{_idDroitGroupe} supprimé.",
                    "Critique"
               );
          }

          return ok ? Results.NoContent() : Results.NotFound("Le droit n'existe pas");
     }
}
