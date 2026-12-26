using back.Enums;

namespace back.ModelsImport;

public sealed class PersonnageMortRequete
{
    public bool SansRemplacement { get; set; }
    public int? IdPlaneteOrigine { get; set; }
    public int? IdSpecialite { get; set; }
    public string? Nom { get; set; }
    public string? Matricule { get; set; }
    public string? GroupeSanguin { get; set; }
    public string? DateNaissance { get; set; }
    public required string DateMort { get; set; }
    public string? EtatService { get; set; }
    public bool EstFormateur { get; set; }
    public bool EstFormateurSpecialite { get; set; }
    public bool FormationFaite { get; set; }
    public string? ElogeFunebre { get; set; }
    public required int IdCampagne { get; set; }
    public EStatutDisparition Statut { get; set; }
}

public sealed class PersonnageMort2Requete
{
    public required int IdGrade { get; set; }
    public required int IdSpecialite { get; set; }
    public required string Nom { get; set; }
    public required int NbOperation { get; set; }
    public required string DateNaissance { get; set; }
    public required string DateMort { get; set; }
    public string? ElogeFunebre { get; set; }
    public required int IdCampagne { get; set; }
    public EStatutDisparition Statut { get; set; }
    public int? IdCompte { get; set; }
}

public sealed class PersonnageMortModifierRequete
{
    public required string Nom { get; set; }
    public required int NbOperation { get; set; }
    public required string DateNaissance { get; set; }
    public required string DateMort { get; set; }
    public string? ElogeFunebre { get; set; }
    public required int IdCampagne { get; set; }
    public EStatutDisparition Statut { get; set; }
    public int? IdCompte { get; set; }
}
