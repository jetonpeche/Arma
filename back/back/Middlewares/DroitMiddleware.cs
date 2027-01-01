
using back.Extensions;
using back.Models;
using LiteDB;
using Microsoft.AspNetCore.Authorization;

namespace back.Middlewares;

public class DroitMiddleware : IEndpointFilter
{
     public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        var isAnonymousAllowed = context.HttpContext.GetEndpoint()?.Metadata.GetMetadata<IAllowAnonymous>() != null;

          if (isAnonymousAllowed)
               return await next(context);

        // recupere le groupe de l'endpoint
        var routeSplit = context.HttpContext.Request.Path.Value!.Split('/');
          if (routeSplit.Length < 3)
               return Results.NotFound();

          string nomMapGroupe = routeSplit[2];
          string verbeHttp = context.HttpContext.Request.Method;

          if (nomMapGroupe is "bot-discord" or "authentification")
               return await next(context);

          if (verbeHttp == HttpMethods.Get)
          {
               if (nomMapGroupe is "specialite" or "grade" or "vote")
                    return await next(context);

               if (nomMapGroupe is "personnage" && (routeSplit.Length <= 3 || routeSplit[3] != "lister-comptes"))
                    return await next(context);

               if (nomMapGroupe is "log" && (routeSplit.Length <= 3 || routeSplit[3] != "lister"))
                    return await next(context);
          }
        
          else if (verbeHttp == HttpMethods.Put && nomMapGroupe is "parametre")
               return await next(context);

          using var db = new LiteDatabase(Constant.BDD_NOM);

          int idPersonnage = context.HttpContext.RecupererIdPersonnage();

          var persoCol = db.GetCollection<Personnage>();
          var perso = persoCol.Include(x => x.DroitGroupe).FindById(idPersonnage);
          if (perso?.IdCompte is > 0)
               perso = persoCol.Include(x => x.DroitGroupe).FindById(perso.IdCompte.Value);

          var droitGroupe = perso?.DroitGroupe;

          if (droitGroupe is null)
            return Results.NotFound("Le personnage n'existe pas");

          if (nomMapGroupe is "systeme" or "asteroide" or "secteur")
               nomMapGroupe = "planete-origine";

          var droit = droitGroupe.ListeDroit.FirstOrDefault(x => x.RouteGroupe == nomMapGroupe);

          if (nomMapGroupe is "log" && routeSplit.Length > 3 && routeSplit[3] == "lister")
               return droitGroupe.PeutVoirLogs ? await next(context) : Results.Forbid();

          if (nomMapGroupe is "personnage" && routeSplit.Length > 3 && routeSplit[3] == "lister-comptes")
               return (droitGroupe.PeutVoirComptes || droitGroupe.PeutSupprimerCompte) ? await next(context) : Results.Forbid();

          if (nomMapGroupe is "vote" && verbeHttp == HttpMethods.Put && routeSplit.Length > 3 && routeSplit[3] == "config")
               return droitGroupe.PeutConfigurerVotes ? await next(context) : Results.Forbid();

          if (nomMapGroupe is "personnage" && verbeHttp == HttpMethods.Post && routeSplit.Length > 3 && routeSplit[3] == "ajouter-mon-personnage")
               return await next(context);

          if (nomMapGroupe is not "banque")
          {
               if(droit is null)
                    return Results.Forbid();
          }
        
          if(verbeHttp == HttpMethods.Get)
          {
               if(nomMapGroupe is "boutique")
                    return await next(context);

               if (nomMapGroupe is "medaille" && routeSplit.Length > 3 && routeSplit[3] == "lister-personnage" && droitGroupe.PeutAttribuerMedaille)
                    return await next(context);

               if (nomMapGroupe is "vaisseau" && droitGroupe.PeutGererFlotte && routeSplit.Length > 3 && (routeSplit[3].Contains("posseder") || routeSplit[3] == "lister-contenu-stockage" || routeSplit[3] == "lister"))
                    return await next(context);

               if (droit is not null && !droit.PeutLire)
                    return Results.Forbid();
          }
          else if(verbeHttp == HttpMethods.Post || verbeHttp == HttpMethods.Put || verbeHttp == HttpMethods.Patch)
          {
               if (nomMapGroupe == "upload-fichier" && droitGroupe.PeutModifierSaPhoto)
                    return await next(context);

               if (nomMapGroupe == "personnage" && routeSplit.Length > 3)
               {
                    if (routeSplit[3] == "modifier-etat-service")
                         return (droitGroupe.PeutModifierSonEtatService || (droit?.PeutEcrire ?? false)) ? await next(context) : Results.Forbid();

                    if (routeSplit[3] == "modifier-point")
                         return (droitGroupe.PeutModifierPointBoutique || (droit?.PeutEcrire ?? false)) ? await next(context) : Results.Forbid();

                    if (routeSplit[3] is "ajouter-mort" or "declarer-mort" or "modifier-mort")
                         return (droitGroupe.PeutGererCimetiere || (droit?.PeutEcrire ?? false)) ? await next(context) : Results.Forbid();
               }

               if (nomMapGroupe == "medaille" && routeSplit.Length > 3 && routeSplit[3] == "attribuer")
                    return (droitGroupe.PeutAttribuerMedaille || (droit?.PeutEcrire ?? false)) ? await next(context) : Results.Forbid();

               if (nomMapGroupe == "historique-campagne" && routeSplit.Length > 3 && routeSplit[3] == "verrouiller-campagne")
                    return (droitGroupe.PeutVerrouillerCampagne || (droit?.PeutEcrire ?? false)) ? await next(context) : Results.Forbid();

               if (nomMapGroupe == "boutique" && routeSplit.Length > 3 && routeSplit[3] is "basculer-blocage" or "basculer-blocage-item")
                    return (droitGroupe.PeutReinitialiserBoutique || (droit?.PeutEcrire ?? false)) ? await next(context) : Results.Forbid();

               if (nomMapGroupe == "planete-origine" && droitGroupe.PeutEditerCarte)
                    return await next(context);

               if (nomMapGroupe == "vaisseau" && routeSplit.Length > 3 && (routeSplit[3].Contains("posseder") || routeSplit[3] == "modifier-reparation"))
                    return (droitGroupe.PeutGererFlotte || (droit?.PeutEcrire ?? false)) ? await next(context) : Results.Forbid();

               if(nomMapGroupe == "proposition-achat" && routeSplit.Length > 3 && routeSplit[3] == "ajouter")
               {
                    if(!droitGroupe.PeutProposerLogistiqueMateriel)
                         return Results.Forbid();

                    return await next(context);
               }

               // regles pour les achats de vaisseau, boutique ou de materiel en direct
               if (nomMapGroupe is "vaisseau" or "proposition-achat" or "boutique" or "aeronef" && routeSplit.Length > 3 && routeSplit[3] == "acheter")
               {
                    if(nomMapGroupe is "vaisseau" or "aeronef" && !droitGroupe.PeutAcheterVaisseau)
                         return Results.Forbid();

                    if(nomMapGroupe == "proposition-achat" && !droitGroupe.PeutAcheterLogistiqueMateriel)
                         return Results.Forbid();

                    if(nomMapGroupe == "boutique")
                         return await next(context);
               }

               if (nomMapGroupe is "banque")
               {
                    if (routeSplit.Length > 3 && routeSplit[3] == "modifier" && !droitGroupe.PeutModifierBanque)
                         return Results.Forbid();

                    return await next(context);
               }

               if (droit is not null)
               {
                    if (!droit.PeutLire || !droit.PeutEcrire)
                         return Results.Forbid();    
               }
          }
          else if(verbeHttp == HttpMethods.Delete)
          {
               if (nomMapGroupe == "personnage" && routeSplit.Length > 3)
               {
                    if (routeSplit[3] == "supprimer-medaille" && droitGroupe.PeutAttribuerMedaille)
                         return await next(context);

                    if (routeSplit[3] == "supprimer-mort" && droitGroupe.PeutGererCimetiere)
                         return await next(context);
               }

               if (nomMapGroupe == "boutique" && routeSplit.Length > 3 && routeSplit[3] is "supprimer-tout" or "supprimer-objet-personnage" && droitGroupe.PeutReinitialiserBoutique)
                    return await next(context);

               if (nomMapGroupe == "planete-origine" && droitGroupe.PeutEditerCarte)
                    return await next(context);

               if (nomMapGroupe == "vaisseau" && routeSplit.Length > 3 && routeSplit[3] == "detruit" && droitGroupe.PeutGererFlotte)
                    return await next(context);

               if (droit is null || !droit.PeutLire || !droit.PeutSupprimer)
                    return Results.Forbid();
          }

          return await next(context);
     }
}
