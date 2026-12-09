from datetime import date
from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator, RegexValidator
from django.db import models


class Categorie(models.Model):
    """Catégorie de dépenses (Alimentation, Transport...), propre à chaque utilisateur."""

    utilisateur = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,  # si l'utilisateur est supprimé, ses catégories aussi
        related_name='categories',
    )
    nom = models.CharField(max_length=100)
    # Couleur hexadécimale (#RRGGBB) utilisée dans les graphiques du frontend
    couleur = models.CharField(
        max_length=7,
        default='#3b82f6',
        validators=[RegexValidator(r'^#[0-9A-Fa-f]{6}$', 'Format attendu : #RRGGBB')],
    )

    class Meta:
        verbose_name = 'catégorie'
        verbose_name_plural = 'catégories'
        ordering = ['nom']
        # Un utilisateur ne peut pas avoir deux catégories du même nom
        constraints = [
            models.UniqueConstraint(
                fields=['utilisateur', 'nom'], name='categorie_unique_par_utilisateur'
            ),
        ]

    def __str__(self):
        return self.nom


class Depense(models.Model):
    """Une dépense effectuée par l'utilisateur."""

    utilisateur = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='depenses',
    )
    categorie = models.ForeignKey(
        Categorie,
        # RESTRICT : interdit de supprimer une catégorie qui contient des dépenses,
        # sauf si ces dépenses sont supprimées en même temps (suppression de l'utilisateur).
        # (PROTECT bloquerait aussi ce cas-là.)
        on_delete=models.RESTRICT,
        related_name='depenses',
    )
    # DecimalField plutôt que FloatField : pas d'erreurs d'arrondi sur l'argent
    montant = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text='Montant en DH',
    )
    date = models.DateField(default=date.today)
    description = models.CharField(max_length=255, blank=True)

    class Meta:
        verbose_name = 'dépense'
        verbose_name_plural = 'dépenses'
        ordering = ['-date', '-id']  # les plus récentes d'abord

    def __str__(self):
        return f'{self.montant} DH - {self.categorie} ({self.date})'


class Budget(models.Model):
    """Budget mensuel : global (sans catégorie) ou pour une catégorie précise."""

    utilisateur = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='budgets',
    )
    # Optionnelle : vide = budget global du mois
    categorie = models.ForeignKey(
        Categorie,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='budgets',
    )
    montant = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal('0.01'))],
        help_text='Montant en DH',
    )
    # On stocke toujours le 1er jour du mois (ex : 2026-12-01 pour décembre 2026)
    mois = models.DateField(help_text='Le jour est ramené au 1er du mois')

    class Meta:
        verbose_name = 'budget'
        verbose_name_plural = 'budgets'
        ordering = ['-mois']
        # Un seul budget par utilisateur, catégorie et mois
        constraints = [
            models.UniqueConstraint(
                fields=['utilisateur', 'categorie', 'mois'], name='budget_unique_par_mois'
            ),
        ]

    def save(self, *args, **kwargs):
        # Ramène la date au 1er du mois avant d'enregistrer
        if self.mois:
            self.mois = self.mois.replace(day=1)
        super().save(*args, **kwargs)

    def __str__(self):
        cible = self.categorie or 'Global'
        return f'Budget {cible} - {self.mois:%m/%Y} : {self.montant} DH'
