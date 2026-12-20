import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatTabsModule } from '@angular/material/tabs';
import { ButtonLoader } from '@jetonpeche/angular-mat-input';
import { VoteService } from '@services/VoteService';
import { AuthentificationService } from '@services/AuthentificationService';
import { SnackBarService } from '@services/SnackBarService';
import { MesVotes, PeriodeVote, VotePointGraphique, VotesGlobaux } from '@models/Vote';

@Component({
  selector: 'app-votes',
  providers: [VoteService],
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatFormFieldModule,
    MatInputModule,
    MatTabsModule,
    ButtonLoader
  ],
  templateUrl: './votes.html',
  styleUrl: './votes.scss',
})
export class VotesPage implements OnInit
{
    private voteServ = inject(VoteService);
    private authServ = inject(AuthentificationService);
    private snackBarServ = inject(SnackBarService);

    protected periode = signal<PeriodeVote>('mois');
    protected mesVotes = signal<MesVotes | null>(null);
    protected votesGlobaux = signal<VotesGlobaux | null>(null);
    protected sauvegardeConfig = signal<boolean>(false);

    protected peutConfigurerVotes = computed(() => this.authServ.droitGroupe()?.peutConfigurerVotes ?? false);

    protected progressionPct = computed(() =>
    {
        const m = this.mesVotes();
        if (!m || m.nbVotesRequis <= 0)
            return 0;
        return Math.min(100, Math.round((m.nbVoteActuel / m.nbVotesRequis) * 100));
    });

    protected maxPerso = computed(() => this.CalculerMax(this.mesVotes()?.points ?? []));
    protected maxGlobal = computed(() => this.CalculerMax(this.votesGlobaux()?.points ?? []));

    protected formConfig = new FormGroup({
        nbVotesRequis: new FormControl<number>(10, { nonNullable: true, validators: [Validators.required, Validators.min(1)] }),
        nbPointsBoutiqueGagnes: new FormControl<number>(1, { nonNullable: true, validators: [Validators.required, Validators.min(0)] })
    });

    ngOnInit(): void
    {
        this.ChargerDonnees();
    }

    protected ChangerPeriode(_periode: PeriodeVote): void
    {
        if (this.periode() === _periode)
            return;
        this.periode.set(_periode);
        this.ChargerDonnees();
    }

    protected HauteurBarre(_valeur: number, _max: number): number
    {
        if (_valeur <= 0 || _max <= 0)
            return 0;
        return Math.max(6, Math.round((_valeur / _max) * 100));
    }

    protected AfficherLabel(_index: number, _total: number): boolean
    {
        if (_total <= 12)
            return true;
        return _index === 0 || _index === _total - 1 || _index % 5 === 0;
    }

    protected SauvegarderConfig(): void
    {
        if (this.formConfig.invalid || this.sauvegardeConfig())
            return;

        this.sauvegardeConfig.set(true);
        const val = this.formConfig.getRawValue();

        this.voteServ.ModifierConfig(val).subscribe({
            next: () =>
            {
                this.sauvegardeConfig.set(false);
                this.snackBarServ.Ok('Configuration des votes mise à jour');
                this.ChargerDonnees();
            },
            error: () => this.sauvegardeConfig.set(false)
        });
    }

    private CalculerMax(_points: VotePointGraphique[]): number
    {
        return Math.max(1, ..._points.map(p => p.valeur));
    }

    private ChargerDonnees(): void
    {
        const p = this.periode();

        this.voteServ.MesVotes(p).subscribe({
            next: (res) =>
            {
                this.mesVotes.set(res);
                this.formConfig.patchValue({
                    nbVotesRequis: res.nbVotesRequis,
                    nbPointsBoutiqueGagnes: res.nbPointsBoutiqueGagnes
                });
            }
        });

        this.voteServ.VotesGlobaux(p).subscribe({
            next: (res) => this.votesGlobaux.set(res)
        });
    }
}
