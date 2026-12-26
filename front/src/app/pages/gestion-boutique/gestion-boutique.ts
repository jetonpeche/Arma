import { AfterViewInit, Component, inject, OnInit, signal, viewChild } from '@angular/core';
import { BoutiqueAdmin } from '@models/Boutique';
import { MatIcon } from "@angular/material/icon";
import { BoutiqueService } from '@services/BoutiqueService';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ButtonLoader, InputFile } from "@jetonpeche/angular-mat-input";
import { DialogConfirmationService } from '@services/DialogConfirmationService';
import { SnackBarService } from '@services/SnackBarService';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { AjouterModifierBoutique } from '@modals/ajouter-modifier-boutique/ajouter-modifier-boutique';
import { ETypeRessource } from '@enums/ETypeRessource';
import { FichierService } from '@services/FichierService';
import { AuthentificationService } from '@services/AuthentificationService';
import { Droit } from '@models/DroitGroupe';
import { EUrl } from '@enums/EUrl';

@Component({
  selector: 'app-gestion-boutique',
  imports: [MatButtonModule, MatFormFieldModule, MatInputModule, MatTableModule, MatSortModule, MatPaginatorModule, MatIcon, ButtonLoader, InputFile],
  templateUrl: './gestion-boutique.html',
  styleUrl: './gestion-boutique.scss',
})
export class GestionBoutiquePage implements OnInit, AfterViewInit
{
    protected matSort = viewChild.required(MatSort);
    protected matPaginator = viewChild.required(MatPaginator);

    protected displayedColumns: string[] = ["image", "titre", "nb", "action"];
    protected dataSource = signal<MatTableDataSource<BoutiqueAdmin>>(new MatTableDataSource());
    protected btnClick = signal<boolean>(false);
    protected boutiqueBloquee = signal<boolean>(false);
    protected droit: Droit;
    protected droitFichier: Droit;

    private boutiqueServ = inject(BoutiqueService);
    private snackBarServ = inject(SnackBarService);
    private fichierServ = inject(FichierService);
    private dialog = inject(MatDialog);
    private dialogConfirmationServ = inject(DialogConfirmationService);
    private authServ = inject(AuthentificationService);
    protected droitGroupe = this.authServ.droitGroupe;
    private readonly estMobile = window.innerWidth <= 800;

    ngOnInit(): void 
    {
        this.Lister();
        this.boutiqueServ.RecupererConfig().subscribe({
            next: (bloquee) => this.boutiqueBloquee.set(bloquee)
        });

        this.droit = this.authServ.RecupererDroit(EUrl.Boutique);
        this.droitFichier = this.authServ.RecupererDroit(EUrl.UploadFichier);
    }

    protected BasculerBlocageBoutique(): void
    {
        this.boutiqueServ.BasculerBlocageBoutique().subscribe({
            next: (bloquee) =>
            {
                this.boutiqueBloquee.set(bloquee);
                this.snackBarServ.Ok(bloquee ? "La boutique est maintenant verrouillée" : "La boutique est maintenant déverrouillée");
            }
        });
    }

    protected BasculerBlocageItem(_boutique: BoutiqueAdmin): void
    {
        this.boutiqueServ.BasculerBlocageItem(_boutique.id).subscribe({
            next: (estBloquer) =>
            {
                this.dataSource.update(x =>
                {
                    x.data = x.data.map(y => y.id === _boutique.id ? { ...y, estBloquer } : y);
                    return x;
                });
                this.snackBarServ.Ok(estBloquer ? `« ${_boutique.titre} » est bloqué à l'achat` : `« ${_boutique.titre} » est de nouveau achetable`);
            }
        });
    }

    ngAfterViewInit(): void 
    {
        this.matPaginator()._intl.itemsPerPageLabel = "Objet par page";

        this.dataSource.update(x => {
            x.sort = this.matSort();
            x.paginator = this.matPaginator();
            return x;
        });
    }

    protected Recherche(_event: Event): void
    {
        const filterValue = (_event.target as HTMLInputElement).value;

        this.dataSource.update(x => {
            x.filter = filterValue.trim().toLowerCase()
            return x;
        });
    }

    protected UploadFichier(_idBoutique: number, _fichier: File): void
    {
        this.fichierServ.Upload(_idBoutique, ETypeRessource.Boutique, _fichier).subscribe({
            next: (url: string) => 
            {
                this.snackBarServ.Ok("Le fichier a été uploadé");
                this.dataSource.update(x => 
                {
                    x.data = x.data.map(y => 
                    {
                        if (y.id == _idBoutique)
                            return { ...y, urlImageObjet: `${url}?t=${new Date().getTime()}` }
                        
                        return y;
                    });

                    return x;
                });
            }
        });
    }

    protected OuvrirModalConfirmation(_boutique: BoutiqueAdmin): void
    {
        const TITRE = `Confirmation suppression ${_boutique.titre}`;
        const MESSAGE = `Confirmez-vous la suppression de ${_boutique.titre} ?`;

        this.dialogConfirmationServ.Ouvrir(TITRE, MESSAGE).subscribe({
            next: (retour) =>
            {
                if(retour)
                    this.Supprimer(_boutique.id);
            }
        });
    }

    protected OuvrirModalAjouterModifierBoutique(_boutique?: BoutiqueAdmin): void
    {
        const DIALOG_REF = this.dialog.open(AjouterModifierBoutique, {
            width: this.estMobile ? "95%" : "60%", 
            maxWidth: "100vw",
            data: _boutique
        });

        DIALOG_REF.afterClosed().subscribe({
            next: (retour) => 
            {
                if(retour === true)
                    this.Lister();
            }
        });
    }

    protected OuvrirModalConfirmationVider(): void
    {
        this.dialogConfirmationServ.Ouvrir(
            "Vider la boutique",
            "Confirmez-vous la suppression de TOUS les objets de la boutique et de l'inventaire de tous les joueurs ?"
        ).subscribe({
            next: (retour) =>
            {
                if (retour)
                    this.SupprimerTout();
            }
        });
    }

    private SupprimerTout(): void
    {
        this.btnClick.set(true);
        this.boutiqueServ.SupprimerTout().subscribe({
            next: () =>
            {
                this.btnClick.set(false);
                this.dataSource.update(x => {
                    x.data = [];
                    return x;
                });
                this.snackBarServ.Ok("La boutique et les inventaires des joueurs ont été vidés");
            },
            error: () => this.btnClick.set(false)
        });
    }

    private Supprimer(_idBoutique: number): void
    {
        this.btnClick.set(true);
        this.boutiqueServ.Supprimer(_idBoutique).subscribe({
            next: () =>
            {
                this.btnClick.set(false);
                this.snackBarServ.Ok("L'objet a été supprimé");
            },
            error: () => this.btnClick.set(false)
        });
    }

    private Lister(): void
    {
        this.boutiqueServ.ListerAdmin().subscribe({
            next: (retour) =>
            {
                this.dataSource.update(x => {
                    x.data = retour
                    return x;
                });
            }
        });
    }
}
