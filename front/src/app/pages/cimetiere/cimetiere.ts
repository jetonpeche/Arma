import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { PersonnageMort } from '@models/PersonnageMort';
import { PersonnageService } from '@services/PersonnageService';
import { MatButtonModule } from "@angular/material/button";
import { MatDialog } from '@angular/material/dialog';
import { AjouterModifierMort } from './ajouter-modifier-mort/ajouter-modifier-mort';
import { AuthentificationService } from '@services/AuthentificationService';
import { EUrl } from '@enums/EUrl';
import { Droit } from '@models/DroitGroupe';
import { ButtonLoader } from "@jetonpeche/angular-mat-input";
import { DialogConfirmationService } from '@services/DialogConfirmationService';
import { SnackBarService } from '@services/SnackBarService';
import { HistoriqueCampagneService } from '@services/HistoriqueCampagneService';
import { Campagne } from '@models/Campagne';
import { EStatutDisparition } from '@enums/EStatutDisparition';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';

@Component({
  selector: 'app-cimetiere',
  imports: [MatCardModule, MatDividerModule, MatIconModule, MatButtonModule, ButtonLoader, MatFormFieldModule, MatSelectModule],
  templateUrl: './cimetiere.html',
  styleUrl: './cimetiere.scss',
})
export class Cimetiere implements OnInit
{
    protected droit: Droit;
    protected btnClick = signal<boolean>(false);
    protected liste = signal<PersonnageMort[]>([]);
    protected listeCampagne = signal<Campagne[]>([]);
    protected idCampagneFiltre = signal<number | null>(null);
    protected statutFiltre = signal<EStatutDisparition | null>(null);
    protected readonly EStatutDisparition = EStatutDisparition;

    protected listeFiltree = computed(() =>
    {
      const idCampagne = this.idCampagneFiltre();
      const statut = this.statutFiltre();

      return this.liste().filter(x =>
        (idCampagne === null || x.idCampagne === idCampagne) &&
        (statut === null || x.statut === statut)
      );
    });

    private personnageServ = inject(PersonnageService);
    private histoCampagneServ = inject(HistoriqueCampagneService);
    private authServ = inject(AuthentificationService);
    protected droitGroupe = this.authServ.droitGroupe;
    private dialogConfirmationServ = inject(DialogConfirmationService);
    private snackBarServ = inject(SnackBarService);
    private dialog = inject(MatDialog);
    private readonly estMobile = window.innerWidth <= 800;

    ngOnInit(): void 
    {
      this.droit = this.authServ.RecupererDroit(EUrl.Personnage);
      this.ListerPersonnageMort();
      this.ListerCampagne();
    }

  protected OuvrirModalAjouterModifierMort(_personnageMort?: PersonnageMort): void
  {
    this.dialog.open(AjouterModifierMort, { data: _personnageMort, width: this.estMobile ? "95%" : "60%", maxWidth: "100vw" }).afterClosed().subscribe({
      next: (retour) => 
      {
        if(retour === true)
          this.ListerPersonnageMort();
      }
    });
  }

  protected OuvrirModalConfirmationSupprimer(_personnageMort: PersonnageMort): void
  {
    this.dialogConfirmationServ.Ouvrir("Suppression d'une tombe", `Confirmez-vous la suppression de la tombe de ${_personnageMort.nom} ?`).subscribe({
      next: (retour) =>
      {
        if(retour)
          this.Supprimer(_personnageMort.id);
      }
    });
  }

  private Supprimer(_idPersonnageMort: number): void
  {
    this.btnClick.set(true);
    this.personnageServ.SupprimerMort(_idPersonnageMort).subscribe({
      next: () => 
      {
        this.btnClick.set(false);
        this.liste.update(x => x.filter(y => y.id != _idPersonnageMort));
        this.snackBarServ.Ok("La tombe a été supprimée");
      }, error : () => this.btnClick.set(false)
    });
  }

  private ListerPersonnageMort(): void
  {
    this.personnageServ.ListerMort().subscribe({
      next: (retour) => {
        this.liste.set(retour);
      }
    });
  }

  private ListerCampagne(): void
  {
    this.histoCampagneServ.ListerCampagne().subscribe({
      next: (retour) => {
        this.listeCampagne.set(retour);
      }
    });
  }
}
