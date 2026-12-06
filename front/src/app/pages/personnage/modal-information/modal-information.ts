import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatTabsModule } from '@angular/material/tabs';
import { Personnage } from '@models/Personnage';
import { BoutiquePage } from "../../boutique/boutique";
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Droit } from '@models/DroitGroupe';
import { AuthentificationService } from '@services/AuthentificationService';
import { EUrl } from '@enums/EUrl';
import { DialogConfirmationService } from '@services/DialogConfirmationService';
import { PersonnageService } from '@services/PersonnageService';
import { SnackBarService } from '@services/SnackBarService';

@Component({
  selector: 'app-modal-information',
  imports: [MatDialogModule, MatIconModule, MatTooltipModule, MatTabsModule, MatButtonModule, BoutiquePage, FormsModule],
  templateUrl: './modal-information.html',
  styleUrl: './modal-information.scss',
})
export class ModalInformation implements OnInit
{
    protected droit: Droit;
    protected dialogData: Personnage = inject(MAT_DIALOG_DATA);
    protected editionEtatService = signal<boolean>(false);
    protected etatServiceEdition = signal<string>('');
    protected sauvegardeEnCours = signal<boolean>(false);

    private authServ = inject(AuthentificationService);
    private personnageServ = inject(PersonnageService);
    private dialogConfirmationServ = inject(DialogConfirmationService);
    private snackBarServ = inject(SnackBarService);
    protected droitGroupe = this.authServ.droitGroupe;
    protected idPersonnageConnecte = this.authServ.RecupererIdPersonnage();

    ngOnInit(): void 
    {
        this.droit = this.authServ.RecupererDroit(EUrl.Personnage);
    }

    protected EstMonPersonnage(): boolean
    {
        return this.dialogData.id === this.idPersonnageConnecte || this.dialogData.idCompte === this.idPersonnageConnecte;
    }

    protected ActiverEditionEtatService(): void
    {
        this.etatServiceEdition.set(this.dialogData.etatService ?? '');
        this.editionEtatService.set(true);
    }

    protected SauvegarderEtatService(): void
    {
        const texte = this.etatServiceEdition().trim() || null;
        this.sauvegardeEnCours.set(true);
        this.personnageServ.ModifierEtatService(texte, this.dialogData.id).subscribe({
            next: () =>
            {
                this.dialogData.etatService = texte;
                this.editionEtatService.set(false);
                this.sauvegardeEnCours.set(false);
                this.snackBarServ.Ok("État de service mis à jour");
            },
            error: () => this.sauvegardeEnCours.set(false)
        });
    }

    protected SupprimerMedaille(_medaille: any): void 
    {
        this.dialogConfirmationServ.Ouvrir("Révoquer une médaille", `Confirmez-vous la révoquation de la medaille ${_medaille.nom}`).subscribe({
            next: (retour) =>
            {
                if(retour)
                    this.Supprimer(_medaille.id);
            }
        });
    }

    private Supprimer(_idMedaille: number): void
    {
        this.personnageServ.SupprimerMedaille(_idMedaille, this.dialogData.id).subscribe({
            next: () => 
                {
                    this.dialogData.listeMedaille = this.dialogData.listeMedaille.filter(m => m.id !== _idMedaille);
                    this.snackBarServ.Ok("La médaille est révoquée");
                }
        });
    }
}
