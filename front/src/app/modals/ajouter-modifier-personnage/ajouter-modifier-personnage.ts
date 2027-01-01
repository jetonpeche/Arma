import { Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { InputText, InputNumber, ButtonLoader, InputAutocomplete, AutocompleteDataSource, InputTextarea } from "@jetonpeche/angular-mat-input";
import { GridContainer, GridElement } from "@jetonpeche/angular-responsive";
import {MatCheckboxModule} from '@angular/material/checkbox';
import { GradeService } from '@services/GradeService';
import { PlaneteService } from '@services/PlaneteService';
import { SpecialiteService } from '@services/SpecialiteService';
import { PersonnageService } from '@services/PersonnageService';
import { Personnage } from '@models/Personnage';
import { SnackBarService } from '@services/SnackBarService';
import { MatFormFieldModule } from '@angular/material/form-field';
import { FormationLeger } from '@models/Formation';
import { FormationService } from '@services/FormationService';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { HistoriqueCampagneService } from '@services/HistoriqueCampagneService';
import { Campagne } from '@models/Campagne';
import { EStatutDisparition } from '@enums/EStatutDisparition';

@Component({
  selector: 'app-ajouter-modifier-personnage',
  imports: [MatDialogModule, MatSelectModule, MatFormFieldModule, MatCheckboxModule, MatButtonModule, MatIconModule, MatDividerModule, MatTooltipModule, ReactiveFormsModule, InputText, GridContainer, GridElement, InputNumber, ButtonLoader, InputAutocomplete, InputTextarea],
  templateUrl: './ajouter-modifier-personnage.html',
  styleUrl: './ajouter-modifier-personnage.scss',
})
export class AjouterModifierPersonnage implements OnInit
{
    protected form: FormGroup;
    protected modeMort: boolean = false;
    protected modeJoueur: boolean = false;
    protected estModification: boolean = false;
    protected sansRemplacement = signal<boolean>(true);
    protected labelBtn = signal<string>("Ajouter");
    protected btnClick = signal<boolean>(false);

    protected dataSourceGrade = signal<AutocompleteDataSource[]>([]);
    protected dataSourcePlanete = signal<AutocompleteDataSource[]>([]);
    protected dataSourceSpecialite = signal<AutocompleteDataSource[]>([]);
    protected listeFormation = signal<FormationLeger[]>([]);
    protected listeCampagne = signal<Campagne[]>([]);
    protected listeCompte = signal<Personnage[]>([]);
    protected readonly EStatutDisparition = EStatutDisparition;

    private matDialogData = inject<Personnage>(MAT_DIALOG_DATA);
    private gradeServ = inject(GradeService);
    private planeteServ = inject(PlaneteService);
    private specialiteServ = inject(SpecialiteService);
    private personnageServ = inject(PersonnageService);
    private snackBarServ = inject(SnackBarService);
    private formationServ = inject(FormationService);
    private historiqueCampagneServ = inject(HistoriqueCampagneService);
    private dialogRef = inject(MatDialogRef<AjouterModifierPersonnage>);

  ngOnInit(): void 
  {
    this.modeMort = (this.matDialogData as any)?.modeMort ?? false;
    this.modeJoueur = (this.matDialogData as any)?.modeJoueur ?? false;
    this.estModification = !!this.matDialogData && !this.modeMort && !this.modeJoueur;

    if(!this.modeMort && !this.modeJoueur)
    {
        this.ListerGrade();
        this.ListerFormationLeger();
        this.ListerCompte();
    }
    else if (this.modeMort)
    {
        this.ListerCampagne();
    }

    this.ListerPlanete();
    this.ListerSpecialite();

    this.form = new FormGroup({
        nom: new FormControl<string>(
            this.matDialogData?.nom ?? "", 
            [Validators.required, Validators.maxLength(100)]
        ),
        nomDiscord: new FormControl<string>(
            this.matDialogData?.nomDiscord ?? "", 
            [Validators.required, Validators.maxLength(100)]
        ),
        matricule: new FormControl<string>(
            this.matDialogData?.matricule ?? "", 
            [Validators.required, Validators.maxLength(40)]
        ),
        groupeSanguin: new FormControl<string>(
            this.matDialogData?.groupeSanguin ?? "", 
            [Validators.required, Validators.maxLength(5)]
        ),
        dateNaissance: new FormControl<string>(
            this.matDialogData?.dateNaissance ?? "20 avril 2504", 
            [Validators.required]
        ),
        etatService: new FormControl<string | null>(
            this.matDialogData?.etatService, 
            [Validators.maxLength(5_000)]
        ),
        nbPointBoutique: new FormControl<number>(
            this.matDialogData?.nbPointBoutique ?? 0, 
            [Validators.required, Validators.min(0)]
        ),
      idGrade: new FormControl<number>(
        this.matDialogData?.grade?.id ?? 0, 
        [Validators.required]
      ),
      idPlaneteOrigine: new FormControl<number>(
        this.matDialogData?.planeteOrigine?.id ?? 0, 
        [Validators.required]
      ),
      idSpecialite: new FormControl<number | null>(this.matDialogData?.specialite?.id),
      formationFaite: new FormControl<boolean>(this.matDialogData?.formationFaite ?? false),
      nbOperation: new FormControl<number>(this.matDialogData?.nbOperation ?? 0, [Validators.min(0)]),
      nbOperationGradeBloquer: new FormControl<number>(this.matDialogData?.nbOperationGradeBloquer ?? 0, [Validators.min(0)]),
      listeFormation: new FormControl<string[]>(this.matDialogData?.listeFormation ?? []),
      estFormateur: new FormControl<boolean>(this.matDialogData?.estFormateur ?? false),
      estFormateurSpecialite: new FormControl<boolean>(this.matDialogData?.estFormateurSpecialite ?? false),
      estPnj: new FormControl<boolean>(this.matDialogData?.estPnj ?? false),
      idCompte: new FormControl<number | null>(this.matDialogData?.idCompte ?? null)
    });

        if(this.modeMort)
        {
            this.form.removeControl("nbOperation");
            this.form.removeControl("nbOperationGradeBloquer");
            this.form.removeControl("listeFormation");
            this.form.removeControl("nomDiscord");
            this.form.removeControl("idGrade");
            this.form.removeControl("nbPointBoutique");
            this.form.removeControl("estPnj");
            this.form.removeControl("idCompte");
            this.form.addControl("elogeFunebre", new FormControl(null, [Validators.maxLength(1500)]));
            this.form.addControl("dateMort", new FormControl(null, [Validators.required]));
            this.form.addControl("idCampagne", new FormControl<number | null>(null, [Validators.required]));
            this.form.addControl("statut", new FormControl<EStatutDisparition>(EStatutDisparition.KIA, [Validators.required]));
            this.form.addControl("sansRemplacement", new FormControl<boolean>(true));
            this.AppliquerValidatorsMort(true);
        }

        if(this.modeJoueur)
        {
            this.form.removeControl("nomDiscord");
            this.form.removeControl("idGrade");
            this.form.removeControl("nbPointBoutique");
            this.form.removeControl("nbOperation");
            this.form.removeControl("nbOperationGradeBloquer");
            this.form.removeControl("listeFormation");
            this.form.removeControl("idCompte");
            this.form.removeControl("estFormateur");
            this.form.removeControl("estFormateurSpecialite");
            this.form.removeControl("formationFaite");
            this.form.removeControl("estPnj");
            this.form.controls["idSpecialite"].setValidators([Validators.required]);
            this.form.controls["idSpecialite"].updateValueAndValidity();
            this.labelBtn.set("Créer mon personnage");
        }
        else if(this.modeMort)
            this.labelBtn.set("Déclarer mort");

        else if(this.estModification)
            this.labelBtn.set("Modifier");

        if (!this.modeMort && !this.modeJoueur)
        {
            this.AppliquerModePnj(this.form.controls["estPnj"].value);
            this.form.controls["estPnj"].valueChanges.subscribe((estPnj: boolean) => this.AppliquerModePnj(estPnj));
            this.form.controls["idCompte"].valueChanges.subscribe((idCompte: number | null) =>
            {
                if (idCompte)
                {
                    const compte = this.listeCompte().find(c => c.id === idCompte);
                    if (compte?.nomDiscord)
                        this.form.controls["nomDiscord"].setValue(compte.nomDiscord);
                }
            });
        }
  }

  protected GenererMatricule(): void
  {
    const bloc1 = Math.floor(Math.random() * 100000).toString().padStart(5, '0');
    const bloc2 = Math.floor(Math.random() * 100000).toString().padStart(5, '0');
    const nomSplit = ((this.form.controls["nom"]?.value as string) ?? "").trim().split(' ');
    const p1 = nomSplit[0]?.trim().charAt(0).toUpperCase() || 'X';
    const p2 = nomSplit.length > 1 ? (nomSplit[1]?.trim().charAt(0).toUpperCase() || 'X') : 'X';
    this.form.controls["matricule"].setValue(`${bloc1}-${bloc2}-${p2}${p1}`);
  }

  private AppliquerModePnj(_estPnj: boolean): void
  {
    const ctrlDiscord = this.form.controls["nomDiscord"];
    if (!ctrlDiscord) return;

    if (_estPnj)
    {
      this.form.controls["idCompte"].setValue(null, { emitEvent: false });
      this.form.controls["nbPointBoutique"].setValue(0, { emitEvent: false });
      this.form.controls["nbOperationGradeBloquer"].setValue(0, { emitEvent: false });
      ctrlDiscord.clearValidators();
      if (!ctrlDiscord.value)
        ctrlDiscord.setValue("PNJ", { emitEvent: false });
    }
    else
    {
      ctrlDiscord.setValidators([Validators.required, Validators.maxLength(100)]);
      if (ctrlDiscord.value === "PNJ")
        ctrlDiscord.setValue("", { emitEvent: false });
    }
    ctrlDiscord.updateValueAndValidity();
  }

  protected BasculerSansRemplacement(_checked: boolean): void
  {
    this.sansRemplacement.set(_checked);
    this.form.controls["sansRemplacement"].setValue(_checked);
    this.AppliquerValidatorsMort(_checked);
  }

  private AppliquerValidatorsMort(_sansRemplacement: boolean): void
  {
    const champsRequis = ["nom", "matricule", "dateNaissance", "groupeSanguin", "idPlaneteOrigine"];
    for (const champ of champsRequis)
    {
      const ctrl = this.form.controls[champ];
      if (!ctrl) continue;
      if (_sansRemplacement)
        ctrl.clearValidators();
      else
        ctrl.setValidators([Validators.required]);
      ctrl.updateValueAndValidity();
    }
  }

  protected NomFormation(): void
  {
    return this.form.controls["listeFormation"].value?.[0] ?? "";
  }

  protected ValiderFormMort(): void
  {
    if(this.form.invalid)
      return;

      this.btnClick.set(true);

      this.personnageServ.DeclarerMort(this.matDialogData.id, this.form.value).subscribe({
        next: () =>
        {
          this.btnClick.set(false);
          this.snackBarServ.Ok("Le personnage a été declaré mort, paix a son âme");
          this.dialogRef.close(true);
        },
        error: () => this.btnClick.set(false)
      });
  }

  protected ValiderForm(): void
  {
    if(this.form.invalid)
      return;

    this.btnClick.set(true);

    if(this.modeJoueur)
    {
      this.personnageServ.AjouterMonPersonnage(this.form.value).subscribe({
        next: () =>
        {
          this.btnClick.set(false);
          this.snackBarServ.Ok("Votre personnage a été créé et est en attente de validation");
          this.dialogRef.close(true);
        },
        error: () => this.btnClick.set(false)
      });
    }
    else if(!this.matDialogData)
    {
      this.personnageServ.Ajouter(this.form.value).subscribe({
        next: () => 
        {
          this.btnClick.set(false);
          this.snackBarServ.Ok("Le personnage a été ajouté");
          this.dialogRef.close(true);
        },
        error: () => this.btnClick.set(false)
      });
    }
    else
    {
      this.personnageServ.Modifier(this.matDialogData.id, this.form.value).subscribe({
        next: () => 
        {
          this.btnClick.set(false);
          this.snackBarServ.Ok("Le personnage a été modifié");
          this.dialogRef.close(true);
        },
        error: () => this.btnClick.set(false)
      });
    }
  }

  private ListerFormationLeger(): void
  {
    this.formationServ.ListerLeger().subscribe({
        next: (retour) => this.listeFormation.set(retour)
    });
  }

  private ListerGrade(): void
  {
    this.gradeServ.ListerLeger().subscribe({
      next: (x) => 
      {
        this.dataSourceGrade.set(x.map(y => ({ value: y.id, display: y.nom })));
      }
    });
  }

  private ListerPlanete(): void
  {
    this.planeteServ.ListerLeger().subscribe({
      next: (x) => 
      {
        this.dataSourcePlanete.set(x.map(y => ({ value: y.id, display: y.nom })));
      }
    });
  }

  private ListerCampagne(): void
  {
    this.historiqueCampagneServ.ListerCampagne().subscribe({
      next: (x) => this.listeCampagne.set(x)
    });
  }

  private ListerSpecialite(): void
  {
    this.specialiteServ.ListerLeger().subscribe({
      next: (x) => 
      {
        this.dataSourceSpecialite.set(x.map(y => ({ value: y.id, display: y.nom })));
      }
    });
  }

  private ListerCompte(): void
  {
    this.personnageServ.Lister().subscribe({
      next: (x) =>
      {
        const idActuel = this.matDialogData?.id;
        const comptes = x
          .filter(p => !p.idCompte && !p.estPnj && p.id !== idActuel)
          .sort((a, b) => (a.nomDiscord || a.nom).localeCompare(b.nomDiscord || b.nom));
        this.listeCompte.set(comptes);
      }
    });
  }
}
