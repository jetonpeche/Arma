import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { AuthentificationService } from '@services/AuthentificationService';
import { SnackBarService } from '@services/SnackBarService';
import { environment } from '../../../environements/environement';

export type ModalSupprimerCompteData = {
    idCompte: number;
    nomCompte: string;
    nomDiscord?: string;
};

@Component({
  selector: 'app-modal-supprimer-compte',
  imports: [FormsModule, MatDialogModule, MatButtonModule, MatIconModule, MatFormFieldModule, MatInputModule],
  templateUrl: './modal-supprimer-compte.html',
  styleUrl: './modal-supprimer-compte.scss',
})
export class ModalSupprimerCompte
{
    private authServ = inject(AuthentificationService);
    private snackBarServ = inject(SnackBarService);
    private dialogRef = inject(MatDialogRef<ModalSupprimerCompte>);
    private data = inject<ModalSupprimerCompteData | null>(MAT_DIALOG_DATA, { optional: true });

    protected readonly estAutreCompte: boolean = !!this.data;
    protected readonly nomAttendu: string = (this.data ? this.data.nomCompte : (environment.utilisateur?.nom ?? '')).trim();
    protected readonly nomDiscordCible: string = (this.data?.nomDiscord ?? '').trim();
    protected saisie = signal<string>('');
    protected suppressionEnCours = signal<boolean>(false);

    protected confirmationValide = computed(() =>
        this.nomAttendu.length > 0 && this.saisie().trim() === this.nomAttendu
    );

    protected ConfirmerSuppression(): void
    {
        if (!this.confirmationValide() || this.suppressionEnCours())
            return;

        this.suppressionEnCours.set(true);
        const confirmation = this.saisie().trim();
        const requete$ = this.data
            ? this.authServ.SupprimerCompteParId(this.data.idCompte, confirmation)
            : this.authServ.SupprimerCompte(confirmation);

        requete$.subscribe({
            next: () =>
            {
                this.suppressionEnCours.set(false);
                this.snackBarServ.Ok(
                    this.estAutreCompte
                        ? `Le compte « ${this.nomAttendu} » et toutes ses données ont été définitivement supprimés.`
                        : 'Votre compte et toutes vos données ont été définitivement supprimés.'
                );
                this.dialogRef.close(true);
            },
            error: () => this.suppressionEnCours.set(false)
        });
    }
}
