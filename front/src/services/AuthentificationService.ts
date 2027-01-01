import { HttpClient } from "@angular/common/http";
import { DestroyRef, inject, signal } from "@angular/core";
import { Observable } from "rxjs";
import { environment } from "../environements/environement";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { Authentifier, Authentification, Inscription } from "@models/Authentification";
import { Droit, DroitGroupe } from "@models/DroitGroupe";
import { EUrl } from "@enums/EUrl"
import { EModeBanque } from "@enums/EModeBanque";

export class AuthentificationService
{
    estConnecter = signal<boolean>(false);
    peutModifierBanque = signal<boolean>(false);
    nbPointBanque = signal<number>(0);
    droitGroupe = signal<DroitGroupe>(null);
    discordLie = signal<boolean>(false);

    private http = inject(HttpClient);
    private destroyRef: DestroyRef = inject(DestroyRef);

    private readonly BASE_API = `${environment.urlApi}/authentification`;

    Connexion(_connexion: Authentification): Observable<Authentifier>
    {
        return this.http.post<Authentifier>(`${this.BASE_API}/connexion`, _connexion).pipe(takeUntilDestroyed(this.destroyRef));
    }

    Inscription(_inscription: Inscription): Observable<void>
    {
        return this.http.post<void>(`${this.BASE_API}/inscription`, _inscription).pipe(takeUntilDestroyed(this.destroyRef));
    }

    DiscordUrl(_mode: 'login' | 'link'): Observable<string>
    {
        return this.http.get(`${this.BASE_API}/discord-url`, { params: { mode: _mode }, responseType: 'text' }).pipe(takeUntilDestroyed(this.destroyRef));
    }

    DiscordConnexion(_code: string): Observable<Authentifier>
    {
        return this.http.post<Authentifier>(`${this.BASE_API}/discord-connexion`, { code: _code }).pipe(takeUntilDestroyed(this.destroyRef));
    }

    DiscordLier(_code: string, _state: string): Observable<Authentifier>
    {
        return this.http.post<Authentifier>(`${this.BASE_API}/discord-lier`, { code: _code, state: _state }).pipe(takeUntilDestroyed(this.destroyRef));
    }

    DiscordDelier(): Observable<void>
    {
        return this.http.delete<void>(`${this.BASE_API}/discord-delier`).pipe(takeUntilDestroyed(this.destroyRef));
    }

    FinaliserConnexion(_retour: Authentifier): void
    {
        environment.utilisateur = _retour;
        sessionStorage.setItem("utilisateur", JSON.stringify(_retour));
        this.estConnecter.set(true);
        this.droitGroupe.set(_retour.droit);
        this.nbPointBanque.set(_retour.nbPointBanque);
        this.peutModifierBanque.set(_retour.droit?.peutModifierBanque ?? false);
        this.discordLie.set(!!_retour.discordLie);
    }

    ModifierPointBanque(_prix: number, _mode: EModeBanque = EModeBanque.Modifier): void
    {
        if(_mode == EModeBanque.Modifier)
        {
            var nouveauSolde = environment.utilisateur.nbPointBanque - _prix;

            if(nouveauSolde < 0)
            {
                this.nbPointBanque.set(0);
                environment.utilisateur.nbPointBanque = 0;
            }
            else
            {
                this.nbPointBanque.set(nouveauSolde);
                environment.utilisateur.nbPointBanque = nouveauSolde;
            }
        }
        else
        {
            this.nbPointBanque.update(x => x + _prix);
            environment.utilisateur.nbPointBanque += _prix;
        }

        sessionStorage.setItem("utilisateur", JSON.stringify(environment.utilisateur));
    }

    RecupererDroit(_url: EUrl): Droit | null
    {
        if(!environment.utilisateur)
            return null;

        return (environment.utilisateur as Authentifier)
            .droit.listeDroit.find(x => _url.startsWith(x.routeGroupe, 1));
    }

    RecupererIdPersonnage(): number
    {
        const jwt = (environment.utilisateur as Authentifier | undefined)?.jwt;
        if (!jwt)
            return 0;

        try
        {
            const payload = JSON.parse(atob(jwt.split('.')[1]));
            return Number(payload.id) || 0;
        }
        catch
        {
            return 0;
        }
    }

    SupprimerCompte(_confirmation: string): Observable<void>
    {
        return this.http.delete<void>(`${this.BASE_API}/supprimer-compte`, {
            body: { confirmation: _confirmation }
        }).pipe(takeUntilDestroyed(this.destroyRef));
    }

    SupprimerCompteParId(_idCompte: number, _confirmation: string): Observable<void>
    {
        return this.http.delete<void>(`${this.BASE_API}/supprimer-compte/${_idCompte}`, {
            body: { confirmation: _confirmation }
        }).pipe(takeUntilDestroyed(this.destroyRef));
    }
}