import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIcon } from "@angular/material/icon";
import { EUrl } from '@enums/EUrl';
import { Droit, DroitGroupe } from '@models/DroitGroupe';
import { AuthentificationService } from '@services/AuthentificationService';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { DroitGroupeService } from '@services/DroitGroupeService';
import { DialogConfirmationService } from '@services/DialogConfirmationService';
import { SnackBarService } from '@services/SnackBarService';
import { ButtonLoader } from "@jetonpeche/angular-mat-input";
import { MatDialog } from '@angular/material/dialog';
import { AjouterModifierDroitGroupe } from '@modals/ajouter-modifier-droit-groupe/ajouter-modifier-droit-groupe';
import { ModalGoupeDroitPersonnage } from '@modals/modal-goupe-droit-personnage/modal-goupe-droit-personnage';
import { MatTooltipModule } from '@angular/material/tooltip';

@Component({
  selector: 'app-gestion-droit',
  imports: [FormsModule, MatFormFieldModule, MatInputModule, MatTooltipModule, MatIcon, MatButtonModule, ButtonLoader],
  templateUrl: './gestion-droit.html',
  styleUrl: './gestion-droit.scss',
})
export class GestionDroitPage implements OnInit
{
    protected droit: Droit;
    protected listeDroitGroupe = signal<DroitGroupe[]>([]);
    protected recherche = signal<string>('');
    protected btnClick = signal<boolean>(false);

    protected listeFiltree = computed(() =>
    {
        const terme = this.recherche().toLowerCase().trim();
        const liste = this.listeDroitGroupe();
        const filtree = terme ? liste.filter(g => g.nom.toLowerCase().includes(terme)) : liste;
        return [...filtree].sort((a, b) => Number(b.estDefaut) - Number(a.estDefaut) || a.nom.localeCompare(b.nom));
    });

    protected groupeDefautNom = computed(() => this.listeDroitGroupe().find(x => x.estDefaut)?.nom ?? 'Aucun');

    private dialog = inject(MatDialog);
    private droitGroupeServ = inject(DroitGroupeService);
    private authServ = inject(AuthentificationService);
    private dialogConfirmationServ = inject(DialogConfirmationService);
    private snackBarServ = inject(SnackBarService);
    private readonly estMobile = window.innerWidth <= 800;

    ngOnInit(): void
    {
        this.droit = this.authServ.RecupererDroit(EUrl.DroitGroupe);
        this.Lister();
    }

    protected DefinirCommeDefaut(_droit: DroitGroupe): void
    {
        this.btnClick.set(true);

        this.droitGroupeServ.ModifierDefaut(_droit.id).subscribe({
            next: () => {
                this.btnClick.set(false);
                this.Lister();
                this.snackBarServ.Ok("Groupe de droit par defaut modifié");
            },
            error: () => this.btnClick.set(false)
        });
    }

    protected OuvrirModalDroitGroupePersonnage(): void
    {
        this.dialog.open(ModalGoupeDroitPersonnage, {
            width: this.estMobile ? "95%" : "540px",
            maxWidth: "100vw",
            data: this.listeFiltree().map(x => ({ id: x.id, nom: x.nom }))
        });
    }
    
    protected OuvrirModalAjouterModifierDroitGroupe(_droitGroupe?: DroitGroupe): void
    {
        const DIALOG_REF = this.dialog.open(AjouterModifierDroitGroupe, {
            width: this.estMobile ? "95%" : "70%", 
            maxWidth: "100vw",
            data: _droitGroupe
        });

        DIALOG_REF.afterClosed().subscribe({
            next: (droitGroupeRetour: DroitGroupe | null) =>
            {   
                if(droitGroupeRetour)
                    this.Lister();
            }
        });
    }

    protected OurvrirModalConfirmationSupprimer(_droitGroupe: DroitGroupe): void
    {
        const TITRE = `Supprimer ${_droitGroupe.nom}`;
        const MESSAGE = `Confirmez vous la suppression de ${_droitGroupe.nom} ?`;

        this.dialogConfirmationServ.Ouvrir(TITRE, MESSAGE).subscribe({
            next: (retour) =>
            {
                if(retour)
                    this.Supprimer(_droitGroupe.id);
            }
        });
    }

    private Supprimer(_idDroitGroupe: number): void
    {
        this.btnClick.set(true);

        this.droitGroupeServ.Supprimer(_idDroitGroupe).subscribe({
            next: () =>
            {
                this.listeDroitGroupe.update(x => x.filter(y => y.id != _idDroitGroupe));
                this.btnClick.set(false);
                this.snackBarServ.Ok("Le groupe de droit a été supprimé");
            },
            error: () => this.btnClick.set(false)
        });
    }

    private Lister(): void
    {
        this.droitGroupeServ.Lister().subscribe({
            next: (retour) =>
            {
                this.listeDroitGroupe.set(retour);
            }
        });
    }

    protected RecupererBadgesSpeciaux(_groupe: DroitGroupe): string[]
    {
        const badges: string[] = [];
        if (_groupe.peutVoirLogs) badges.push('Journaux');
        if (_groupe.peutVoirComptes) badges.push('Comptes');
        if (_groupe.peutSupprimerCompte) badges.push('Suppr. Comptes');
        if (_groupe.peutConfigurerVotes) badges.push('Votes');
        if (_groupe.peutModifierBanque) badges.push('Banque');
        if (_groupe.peutAcheterVaisseau) badges.push('Achat Vaisseau');
        if (_groupe.peutAcheterLogistiqueMateriel) badges.push('Achat Log.');
        if (_groupe.peutProposerLogistiqueMateriel) badges.push('Prop. Log.');
        if (_groupe.peutModifierPointBoutique) badges.push('Pts Boutique');
        if (_groupe.peutAttribuerMedaille) badges.push('Médailles');
        if (_groupe.peutGererCimetiere) badges.push('Cimetière');
        if (_groupe.peutVerrouillerCampagne) badges.push('Verr. Campagne');
        if (_groupe.peutEditerCarte) badges.push('Édition Carte');
        if (_groupe.peutGererFlotte) badges.push('Flotte');
        if (_groupe.peutReinitialiserBoutique) badges.push('Reset Boutique');
        if (_groupe.peutModifierSaPhoto) badges.push('Photo Perso');
        if (_groupe.peutModifierSonEtatService) badges.push('État Service');
        return badges;
    }

    protected CompterModules(_groupe: DroitGroupe, _type: 'lecture' | 'ecriture' | 'suppression'): number
    {
        if (_type === 'lecture') return _groupe.listeDroit.filter(d => d.peutLire).length;
        if (_type === 'ecriture') return _groupe.listeDroit.filter(d => d.peutEcrire).length;
        return _groupe.listeDroit.filter(d => d.peutSupprimer).length;
    }
}
