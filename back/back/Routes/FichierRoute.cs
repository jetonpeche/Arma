using back.Enums;
using back.Extensions;
using back.Models;
using back.ModelsImport;
using LiteDB;
using Microsoft.AspNetCore.Mvc;

namespace back.Routes;

public static class FichierRoute
{
     public static RouteGroupBuilder AjouterRouteFichier(this RouteGroupBuilder builder)
     {
          builder.MapPost("", UploadPhoto)
               .WithDescription("Uploader ou remplacer un fichier")
               .DisableAntiforgery()
               .ProducesBadRequest()
               .ProducesNoContent();

          return builder;
     }

     static async Task<IResult> UploadPhoto(
          HttpContext _httpContext,
          [FromForm] FichierRequete _requete
     )
     {
          int idPersonnage = _httpContext.RecupererIdPersonnage();
          using (var dbVerif = new LiteDatabase(Constant.BDD_NOM))
          {
               var droitGroupe = dbVerif.GetCollection<Personnage>().Query()
                    .Include(x => x.DroitGroupe)
                    .Where(x => x.Id == idPersonnage)
                    .Select(x => x.DroitGroupe)
                    .FirstOrDefault();

               bool peutEcrireFichier = droitGroupe?.ListeDroit.FirstOrDefault(x => x.RouteGroupe == "upload-fichier")?.PeutEcrire ?? false;
               bool estMonPersonnage = _requete.idRessource == idPersonnage
                    || dbVerif.GetCollection<Personnage>().Exists(x => x.Id == _requete.idRessource && x.IdCompte == idPersonnage);
               bool peutModifierSaPhoto = droitGroupe?.PeutModifierSaPhoto == true
                    && _requete.TypeRessource == ETypeRessource.Personnage
                    && estMonPersonnage;

               if (!peutEcrireFichier && !peutModifierSaPhoto)
                    return Results.Forbid();
          }

          var resultat = _requete.Fichier.Verifier(1_000_000, [".png", ".jpg", ".jpeg", ".webp"]);

          if (resultat is not EReponseVerifFichier.Ok)
          {
               return Results.BadRequest(resultat switch
               {
                    EReponseVerifFichier.FormatPasAccepter => "Le format est interdit",
                    EReponseVerifFichier.FichierVide => "Le fichier est vide",
                    EReponseVerifFichier.FichierNull => "Le fichier n'existe pas",
                    EReponseVerifFichier.FichierTropCourt => "Erreur fichier",
                    EReponseVerifFichier.SvgDangereux => "Svg dangereux suspecté",
                    _ => "Erreur fichier"
               });
          }

          switch (_requete.TypeRessource)
          {
               case ETypeRessource.Personnage:
                    var nouveauNomFichierPerso = await UploadAsync<Personnage>(
                          _requete.idRessource,
                          _requete.Fichier,
                          Constant.CHEMIN_IMG_PERSONNAGE,
                          (x) => x.NomFichierPhotoIdentite,
                          (x, s) => x.NomFichierPhotoIdentite = s
                    );

                    if (nouveauNomFichierPerso is null)
                         return Results.NotFound("Le personnage n'existe pas");

                    return Results.Ok(ConstruireUrlFichier(_httpContext, Constant.CHEMIN_IMG_PERSONNAGE + nouveauNomFichierPerso));
                
               case ETypeRessource.Grade:
                    var nouveauNomFichierGrade = await UploadAsync<Grade>(
                          _requete.idRessource,
                          _requete.Fichier,
                          Constant.CHEMIN_IMG_GRADE,
                          (x) => x.NomFichierIcone,
                          (x, s) => x.NomFichierIcone = s
                    );

                    return Results.Ok(ConstruireUrlFichier(_httpContext, Constant.CHEMIN_IMG_GRADE + nouveauNomFichierGrade));

               case ETypeRessource.PersonnageSecondaire:
                    var nouveauNomFichierPersoSecondaire = await UploadAsync<PersonnageSecondaire>(
                          _requete.idRessource,
                          _requete.Fichier,
                          Constant.CHEMIN_IMG_PERSONNAGE,
                          (x) => x.NomFichierPhotoIdentite,
                          (x, s) => x.NomFichierPhotoIdentite = s
                    );

                    return Results.Ok(ConstruireUrlFichier(_httpContext, Constant.CHEMIN_IMG_PERSONNAGE + nouveauNomFichierPersoSecondaire));

               case ETypeRessource.Boutique:
                    var nouveauNomFichierBoutique = await UploadAsync<Boutique>(
                         _requete.idRessource,
                         _requete.Fichier,
                         Constant.CHEMIN_IMG_BOUTIQUE,
                         (x) => x.NomFichier,
                         (x, s) => x.NomFichier = s
                    );

                    return Results.Ok(ConstruireUrlFichier(_httpContext, Constant.CHEMIN_IMG_BOUTIQUE + nouveauNomFichierBoutique));

               case ETypeRessource.Vaisseau:
                    var nouveauNomFichierVaisseau = await UploadAsync<Vaisseau>(
                         _requete.idRessource,
                         _requete.Fichier,
                         Constant.CHEMIN_IMG_VAISSEAU,
                         (x) => x.NomFichier,
                         (x, s) => x.NomFichier = s
                    );

                    return Results.Ok(ConstruireUrlFichier(_httpContext, Constant.CHEMIN_IMG_VAISSEAU + nouveauNomFichierVaisseau));

               case ETypeRessource.Medaille:
                    var nouveauNomFichierMedaille = await UploadAsync<Medaille>(
                         _requete.idRessource,
                         _requete.Fichier,
                         Constant.CHEMIN_IMG_MEDAILLE,
                         (x) => x.NomFichier,
                         (x, s) => x.NomFichier = s
                    );

                    return Results.Ok(ConstruireUrlFichier(_httpContext, Constant.CHEMIN_IMG_MEDAILLE + nouveauNomFichierMedaille));

               case ETypeRessource.HistoriqueCampagne:
                    using (var db = new LiteDatabase(Constant.BDD_NOM))
                    {
                         var histo = db.GetCollection<HistoriqueCampagne>()
                              .Include(x => x.Campagne)
                              .FindById(_requete.idRessource);

                         if (histo?.Campagne?.EstVerrouiller == true)
                              return Results.BadRequest("La campagne est verrouillée");
                    }

                    var nouveauNomFichierHistoCampagne = await UploadAsync<HistoriqueCampagne>(
                         _requete.idRessource,
                         _requete.Fichier,
                         Constant.CHEMIN_IMG_CAMPAGNE,
                         (x) => !string.IsNullOrWhiteSpace(_requete.AncienNomFichierHistoriqueCampagne)
                              ? x.ListeNomFichier.Find(f => f == Path.GetFileName(_requete.AncienNomFichierHistoriqueCampagne))
                              : null,
                         (x, s) =>
                         {
                              if(!string.IsNullOrWhiteSpace(_requete.AncienNomFichierHistoriqueCampagne))
                              {
                                   string nomPropre = Path.GetFileName(_requete.AncienNomFichierHistoriqueCampagne);
                                   var index = x.ListeNomFichier.FindIndex(f => f == nomPropre);
                                   if (index >= 0)
                                        x.ListeNomFichier[index] = s!;
                                   else
                                        x.ListeNomFichier.Add(s!);
                              }
                              else
                                   x.ListeNomFichier.Add(s!);
                         }
                    );

                    return Results.Ok(ConstruireUrlFichier(_httpContext, Constant.CHEMIN_IMG_CAMPAGNE + nouveauNomFichierHistoCampagne));

               case ETypeRessource.Planete:
                    var nouveauNomFichierPlanete = await UploadAsync<PlaneteOrigine>(
                         _requete.idRessource,
                         _requete.Fichier,
                         Constant.CHEMIN_IMG_PLANETE,
                         (x) => x.NomFichier,
                         (x, s) => x.NomFichier = s
                    );

                    return Results.Ok(ConstruireUrlFichier(_httpContext, Constant.CHEMIN_IMG_PLANETE + nouveauNomFichierPlanete));

               case ETypeRessource.Specialite:
                    var nouveauNomFichierSpecialite = await UploadAsync<Specialite>(
                         _requete.idRessource,
                         _requete.Fichier,
                         Constant.CHEMIN_IMG_SPECIALITE,
                         (x) => x.NomImage,
                         (x, s) => x.NomImage = s
                    );

                    return Results.Ok(ConstruireUrlFichier(_httpContext, Constant.CHEMIN_IMG_SPECIALITE + nouveauNomFichierSpecialite));

               case ETypeRessource.Aeronef:
                    var nouveauNomFichierAeronef = await UploadAsync<Aeronef>(
                         _requete.idRessource,
                         _requete.Fichier,
                         Constant.CHEMIN_IMG_AERONEF,
                         (x) => x.NomImage,
                         (x, s) => x.NomImage = s
                    );

                    return Results.Ok(ConstruireUrlFichier(_httpContext, Constant.CHEMIN_IMG_AERONEF + nouveauNomFichierAeronef));
                
               case ETypeRessource.Orbat:
                    var nouveauNomFichierOrbat = await UploadAsync<Orbat>(
                          _requete.idRessource,
                          _requete.Fichier,
                          Constant.CHEMIN_IMG_ORBAT,
                          (x) => x.NomImage,
                          (x, s) => x.NomImage = s
                    );

                    return Results.Ok(ConstruireUrlFichier(_httpContext, Constant.CHEMIN_IMG_ORBAT + nouveauNomFichierOrbat));
          }

          return Results.BadRequest("Erreur type de ressource");
     }

     static async Task<string?> UploadAsync<T>(
          int _idRessource, 
          IFormFile _fichier, 
          string _cheminBase, 
          Func<T, string?> _getter, 
          Action<T, string?> _setter
     )
     {
          using var db = new LiteDatabase(Constant.BDD_NOM);

          var col = db.GetCollection<T>();

          var ressource = col.FindById(_idRessource);

          if (ressource is null)
               return null;

          string? nomFichier = _getter(ressource);
          string? nouveauNomFichier = null;

          if (string.IsNullOrWhiteSpace(nomFichier))
          {
               string ext = Path.GetExtension(_fichier.FileName).ToLowerInvariant();
               nouveauNomFichier = $"{Guid.NewGuid()}{ext}";
               _setter(ressource, nouveauNomFichier);

               col.Update(ressource);
          }
          else
          {
               nouveauNomFichier = Path.GetFileName(nomFichier);
          }

          var baseUrl = Path.Join(Environment.CurrentDirectory, _cheminBase);

          if (!Directory.Exists(baseUrl))
               Directory.CreateDirectory(baseUrl);

          await using (MemoryStream memoryStream = new())
          {
               // recupere le fichier dans memoryStream
               await _fichier.CopyToAsync(memoryStream);

               memoryStream.Seek(0, SeekOrigin.Begin);

               File.WriteAllBytes(Path.Combine(baseUrl, nouveauNomFichier), memoryStream.ToArray());
          }

          return nouveauNomFichier;
     }

    static string ConstruireUrlFichier(HttpContext _httpContext, string _nomFichier)
        => $"{_httpContext.Request.Scheme}://{_httpContext.Request.Host.Value}{_httpContext.Request.PathBase.Value}{_nomFichier}";
}
