import { HttpClient, HttpParams } from "@angular/common/http";
import { DestroyRef, inject } from "@angular/core";
import { Observable } from "rxjs";
import { environment } from "../environements/environement";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { Orbite, PlaneteConnecter, PlaneteConnecterSupprimerRequete, PlaneteOrigine, PlaneteOrigineLeger, PlaneteOrigineRequete, PlaneteReparation } from "@models/PlaneteOrigine";
import { SystemePositionRequete } from "@models/Systeme";
import { Pagination } from "@models/Pagination";

export class PlaneteService
{
    private http = inject(HttpClient);
    private destroyRef: DestroyRef = inject(DestroyRef);

    private readonly BASE_API = `${environment.urlApi}/planete-origine`;

    Lister(_idSyteme: number): Observable<PlaneteOrigine[]>
    {
        return this.http.get<PlaneteOrigine[]>(`${this.BASE_API}/lister/${_idSyteme}`).pipe(takeUntilDestroyed(this.destroyRef));
    }

    ListerPaginer(_thermeRecherche: string, _page: number): Observable<Pagination<PlaneteOrigine>>
    {
        let params = new HttpParams()
            .set("page", _page)
            .set("thermeRecherche", _thermeRecherche);

        return this.http.get<Pagination<PlaneteOrigine>>(`${this.BASE_API}/lister-paginer`, { params: params }).pipe(takeUntilDestroyed(this.destroyRef));    
    }

    ListerLeger(): Observable<PlaneteOrigineLeger[]>
    {
        return this.http.get<PlaneteOrigineLeger[]>(`${this.BASE_API}/lister-leger`).pipe(takeUntilDestroyed(this.destroyRef));
    }

    ListerOrigine(): Observable<PlaneteOrigineLeger[]>
    {
        return this.http.get<PlaneteOrigineLeger[]>(`${this.BASE_API}/lister-origine`).pipe(takeUntilDestroyed(this.destroyRef));
    }

    ListerReparation(): Observable<PlaneteReparation[]>
    {
        return this.http.get<PlaneteReparation[]>(`${this.BASE_API}/lister-reparation`).pipe(takeUntilDestroyed(this.destroyRef));
    }

    ListerConnexion(): Observable<PlaneteConnecter[]>
    {
        return this.http.get<PlaneteConnecter[]>(`${this.BASE_API}/lister-connexion`).pipe(takeUntilDestroyed(this.destroyRef));
    }

    Ajouter(_planete: PlaneteOrigineRequete): Observable<number>
    {
        return this.http.post<number>(`${this.BASE_API}/ajouter`, _planete).pipe(takeUntilDestroyed(this.destroyRef));
    }

    AjouterConnexion(_connexion: PlaneteConnecter): Observable<void>
    {
        return this.http.post<void>(`${this.BASE_API}/connecter`, _connexion).pipe(takeUntilDestroyed(this.destroyRef));
    }

    Modifier(_idPlanete: number, _planete: PlaneteOrigineRequete): Observable<void>
    {
        return this.http.put<void>(`${this.BASE_API}/modifier/${_idPlanete}`, _planete).pipe(takeUntilDestroyed(this.destroyRef));
    }
    
    ModifierOrbite(_idPlanete: number, _listeOrbite: Orbite[]): Observable<void>
    {
        return this.http.patch<void>(`${this.BASE_API}/modifier-orbite/${_idPlanete}`, _listeOrbite).pipe(takeUntilDestroyed(this.destroyRef));
    }

    ModifierPosition(_idPlanete: number, _position: SystemePositionRequete): Observable<void>
    {
        return this.http.patch<void>(`${this.BASE_API}/modifier-position/${_idPlanete}`, _position).pipe(takeUntilDestroyed(this.destroyRef));
    }

    Supprimer(_idPlanete: number): Observable<void>
    {
        return this.http.delete<void>(`${this.BASE_API}/supprimer/${_idPlanete}`).pipe(takeUntilDestroyed(this.destroyRef));
    }

    SupprimerConnexion(_planeteConnexion: PlaneteConnecterSupprimerRequete): Observable<void>
    {
        return this.http.delete<void>(`${this.BASE_API}/supprimer-connexion`, { body: _planeteConnexion }).pipe(takeUntilDestroyed(this.destroyRef));
    }
}