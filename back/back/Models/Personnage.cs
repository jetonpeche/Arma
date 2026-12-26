﻿﻿﻿using LiteDB;

namespace back.Models;

public sealed class Personnage
{
     [BsonId]
     public int Id { get; set; }

     [BsonRef]
     public Grade? Grade { get; set; }

     [BsonRef]
     public PlaneteOrigine? PlaneteOrigine { get; set; }

     [BsonRef]
     public PersonnageSecondaire? PersonnageSecondaire { get; set; }

     [BsonRef]
     public Specialite? Specialite { get; set; }

     [BsonRef]
     public DroitGroupe? DroitGroupe { get; set; }

     [BsonRef]
     public List<BoutiquePrix> ListeBoutiquePrix { get; set; } = [];

    public List<MedaillePersonnage> ListeMedaille { get; set; } = [];

    public Parametre Parametre { get; set; } = null!;

     public string? Login { get; set; }
     public string? Mdp { get; set; }
     public string? DiscordId { get; set; }
     public int? IdCompte { get; set; }
     public int? IdGradeAvantMort { get; set; }

    public string NomDiscord { get; set; } = null!;
     public string Nom { get; set; } = null!;
     public string Matricule { get; set; } = null!;
     public string GroupeSanguin { get; set; } = null!;
     public string DateNaissance { get; set; } = null!;
     public string? EtatService { get; set; }
     public string? NomFichierPhotoIdentite { get; set; }
     public int NbOperation { get; set; }
     public int NbOperationGrade { get; set; }
     public string[] ListeFormation { get; set; } = [];
     public int NbPointBoutique { get; set; }
    public int NbVote { get; set; }

    public int NbOperationGradeBloquer { get; set; }

     public bool EstFormateur { get; set; }
     public bool EstFormateurSpecialite { get; set; }
     public bool FormationFaite { get; set; }
     public bool Valider { get; set; }
     public bool EstPnj { get; set; }
     public bool EstMort { get; set; }

     public DateTime? DateDerniereParticipation { get; set; }
     public DateTime DateCreation { get; set; }
}

public sealed class Parametre
{
     public bool ThemeSombreActiver { get; set; }
     public bool SonActiver { get; set; }
     public double Volume { get; set; }
}