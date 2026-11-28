import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { EStatutDisparition } from '@enums/EStatutDisparition';
import { PersonnageMort } from '@models/PersonnageMort';

@Component({
  selector: 'app-modal-detail-mort',
  imports: [MatDialogModule, MatButtonModule, MatIconModule],
  templateUrl: './modal-detail-mort.html',
  styleUrl: './modal-detail-mort.scss',
})
export class ModalDetailMort
{
    protected readonly perso: PersonnageMort = inject(MAT_DIALOG_DATA);
    protected readonly EStatutDisparition = EStatutDisparition;
}
