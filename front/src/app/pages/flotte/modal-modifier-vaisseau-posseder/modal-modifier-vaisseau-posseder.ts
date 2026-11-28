import { Component, inject, OnInit, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { GridContainer, GridElement } from "@jetonpeche/angular-responsive";
import { InputNumber, ButtonLoader, InputTextarea, InputText } from "@jetonpeche/angular-mat-input";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { VaisseauPosseder } from '@models/VaisseauPosseder';
import { VaisseauService } from '@services/VaisseauService';
import { SnackBarService } from '@services/SnackBarService';
import { PlaneteService } from '@services/PlaneteService';
import { PlaneteReparation } from '@models/PlaneteOrigine';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';

@Component({
  selector: 'app-modal-modifier-vaisseau-posseder',
  imports: [MatFormFieldModule, MatSelectModule, ReactiveFormsModule, MatDialogModule, MatButtonModule, GridContainer, GridElement, InputNumber, ButtonLoader, InputTextarea, InputText],
  templateUrl: './modal-modifier-vaisseau-posseder.html',
  styleUrl: './modal-modifier-vaisseau-posseder.scss',
})
export class ModalModifierVaisseauPosseder implements OnInit
{
  protected form: FormGroup;
  protected dialogData: VaisseauPosseder = inject(MAT_DIALOG_DATA);
  protected btnClick = signal(false);
  protected listePlaneteReparation = signal<PlaneteReparation[]>([]);

  private vaisseauServ = inject(VaisseauService);
  private planeteServ = inject(PlaneteService);
  private snackBarServ = inject(SnackBarService);
  private dialogRef = inject(MatDialogRef<ModalModifierVaisseauPosseder>);

  ngOnInit(): void 
  { 
    this.planeteServ.ListerReparation().subscribe({
      next: (retour) =>
      {
        this.listePlaneteReparation.set(
          retour.filter(p => p.listeIdVaisseauReparable.length === 0 || p.listeIdVaisseauReparable.includes(this.dialogData.idVaisseau))
        );
      }
    });

    this.form = new FormGroup({
      nomVaisseauAlias: new FormControl(this.dialogData.nomVaisseauAlias, [Validators.maxLength(100)]),
      nomCommandant: new FormControl(this.dialogData.nomCommandant, [Validators.maxLength(100)]),
      information: new FormControl(this.dialogData.information, [Validators.maxLength(1000)]),
      nbPlaceMarines: new FormControl(this.dialogData.equipage.nbPlaceMarines, [Validators.min(0), Validators.max(this.dialogData.equipage.nbPlaceMarinesMax)]),
      nbPlacePassager: new FormControl(this.dialogData.equipage.nbPlacePassager, [Validators.min(0), Validators.max(this.dialogData.equipage.nbPlacePassagerMax)]),
      idPlaneteReparation: new FormControl<number | null>(this.dialogData.idPlaneteReparation ?? null)
    });
  }

  protected Valider(): void
  {
    if(this.form.invalid)
      return;

    this.btnClick.set(true);

    this.vaisseauServ.ModifierPosseder(this.dialogData.id, this.form.value).subscribe({
      next: () =>
      {
        this.snackBarServ.Ok("Vaisseau mis à jour");
        this.btnClick.set(false);
        this.dialogRef.close(true);
      },
      error: () => this.btnClick.set(false)
    });
  }
}
