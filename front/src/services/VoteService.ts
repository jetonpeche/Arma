import { HttpClient } from "@angular/common/http";
import { DestroyRef, inject } from "@angular/core";
import { Observable } from "rxjs";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { environment } from "../environements/environement";
import { ConfigVote, MesVotes, PeriodeVote, VotesGlobaux } from "@models/Vote";

export class VoteService
{
    private http = inject(HttpClient);
    private destroyRef: DestroyRef = inject(DestroyRef);

    private readonly BASE_API = `${environment.urlApi}/vote`;

    MesVotes(_periode: PeriodeVote): Observable<MesVotes>
    {
        return this.http.get<MesVotes>(`${this.BASE_API}/mes-votes?periode=${_periode}`)
            .pipe(takeUntilDestroyed(this.destroyRef));
    }

    VotesGlobaux(_periode: PeriodeVote): Observable<VotesGlobaux>
    {
        return this.http.get<VotesGlobaux>(`${this.BASE_API}/global?periode=${_periode}`)
            .pipe(takeUntilDestroyed(this.destroyRef));
    }

    RecupererConfig(): Observable<ConfigVote>
    {
        return this.http.get<ConfigVote>(`${this.BASE_API}/config`)
            .pipe(takeUntilDestroyed(this.destroyRef));
    }

    ModifierConfig(_config: ConfigVote): Observable<void>
    {
        return this.http.put<void>(`${this.BASE_API}/config`, _config)
            .pipe(takeUntilDestroyed(this.destroyRef));
    }
}
