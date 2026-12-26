using back.Extensions;
using back.Models;
using back.ModelsImport;
using LiteDB;
using Microsoft.AspNetCore.Mvc;

namespace back.Routes;

public static class BanqueRoute
{
     public static RouteGroupBuilder AjouterRouteBanque(this RouteGroupBuilder builder)
     {
          builder.MapPut("modifier", ModifierAsync)
               .WithDescription("Modifier les points de campagne")
               .ProducesBadRequest()
               .ProducesNoContent();

          builder.MapPut("don/{nbPoint:int}", DonAsync)
               .WithDescription("Donner vos points à la compagnie")
               .ProducesBadRequest()
               .ProducesNoContent();

          return builder;
     }

     async static Task<IResult> ModifierAsync(
          HttpContext _httpContext,
          [FromBody] BanqueRequete _requete
     )
     {
          if (_requete.Mode is not 0 and not 1)
               return Results.BadRequest("Le mode n'existe pas");

          if (_requete.NbPoint <= 0)
               return Results.BadRequest("Le nombre de points doit être superieur à zéro");

          using var db = new LiteDatabase(Constant.BDD_NOM);
          var banque = db.GetCollection<Banque>().Query().First();

          if (_requete.Mode is 0)
               banque.Argent += _requete.NbPoint;

          else
          {
               banque.Argent -= _requete.NbPoint;

               if(banque.Argent < 0)
                    banque.Argent = 0;
          }

          var nomPersonnage = db.GetCollection<Personnage>().Query()
               .Where(x => x.Id == _httpContext.RecupererIdPersonnage())
               .Select(x => x.Nom)
               .First();

          db.GetCollection<Banque>().Update(banque);
          back.Services.LogAuditService.Enregistrer(
               db,
               _httpContext,
               "Banque",
               _requete.Mode is 0 ? "Ajout de points de campagne" : "Retrait de points de campagne",
               $"{(_requete.Mode is 0 ? "+" : "-")}{_requete.NbPoint} CR (nouveau solde : {banque.Argent} CR)",
               "Critique",
               nomPersonnage
          );
          db.GetCollection<Historique>().Insert(new Historique
          {
               Date = DateTime.UtcNow,
               Information = $"{nomPersonnage} a {(_requete.Mode is 0 ? "ajouté(e)" : "retiré(e)")} {_requete.NbPoint} points de campagne"
          });

          return Results.NoContent();
     }

     async static Task<IResult> DonAsync(
          HttpContext _httpContext,
          [FromRoute(Name = "nbPoint")] int _nbPoint
     )
     {
          if (_nbPoint <= 0)
               return Results.BadRequest("Le nombre de point doit être supérieur à zéro");

          using var db = new LiteDatabase(Constant.BDD_NOM);

          int idPersonnage = _httpContext.RecupererIdPersonnage();
          var persoCol = db.GetCollection<Personnage>();
          var perso = persoCol.FindById(idPersonnage);
          if (perso is null)
               return Results.NotFound("Le personnage n'existe pas");

          int idCompte = perso.IdCompte is > 0 ? perso.IdCompte.Value : perso.Id;
          var comptePrincipal = perso.Id == idCompte ? perso : (persoCol.FindById(idCompte) ?? perso);

          if (_nbPoint > comptePrincipal.NbPointBoutique)
               return Results.BadRequest("Fonds insuffisants");

          var banque = db.GetCollection<Banque>().Query().First();
          int montantBanque;
          try
          {
               montantBanque = checked(_nbPoint * 50);
               banque.Argent = checked(banque.Argent + montantBanque);
          }
          catch (OverflowException)
          {
               return Results.BadRequest("Montant trop élevé");
          }

          comptePrincipal.NbPointBoutique -= _nbPoint;

          db.GetCollection<Banque>().Update(banque);
          persoCol.Update(comptePrincipal);
          back.Services.LogAuditService.Enregistrer(
               db,
               _httpContext,
               "Banque",
               "Don à la compagnie",
               $"+{montantBanque} CR ({_nbPoint} points boutique donnés).",
               "Info"
          );

          return Results.NoContent();
     }
}
