import { UpperCasePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { LogAudit } from '@models/LogAudit';
import { LogService } from '@services/LogService';

@Component({
  selector: 'app-logs',
  imports: [UpperCasePipe, FormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatSelectModule, MatTooltipModule],
  templateUrl: './logs.html',
  styleUrl: './logs.scss',
})
export class LogsPage implements OnInit
{
    protected listeLogs = signal<LogAudit[]>([]);
    protected chargement = signal<boolean>(false);

    protected recherche = signal<string>('');
    protected filtreSeverite = signal<string>('');
    protected filtreCategorie = signal<string>('');

    protected categories = computed(() =>
    {
        const set = new Set(this.listeLogs().map(x => x.categorie));
        return Array.from(set).sort();
    });

    protected logsFiltres = computed(() =>
    {
        const terme = this.recherche().toLowerCase().trim();
        const sev = this.filtreSeverite();
        const cat = this.filtreCategorie();

        return this.listeLogs().filter(x =>
            (!sev || x.severite === sev) &&
            (!cat || x.categorie === cat) &&
            (!terme ||
                x.auteur.toLowerCase().includes(terme) ||
                x.action.toLowerCase().includes(terme) ||
                x.details.toLowerCase().includes(terme) ||
                x.categorie.toLowerCase().includes(terme))
        );
    });

    protected nbCritiques = computed(() => this.logsFiltres().filter(x => x.severite === 'Critique').length);
    protected nbImportants = computed(() => this.logsFiltres().filter(x => x.severite === 'Important').length);

    private logServ = inject(LogService);

    ngOnInit(): void
    {
        this.Charger();
    }

    protected Charger(): void
    {
        this.chargement.set(true);
        this.logServ.Lister().subscribe({
            next: (retour) =>
            {
                this.listeLogs.set(retour);
                this.chargement.set(false);
            },
            error: () => this.chargement.set(false)
        });
    }

    protected ReinitialiserFiltres(): void
    {
        this.recherche.set('');
        this.filtreSeverite.set('');
        this.filtreCategorie.set('');
    }
}
