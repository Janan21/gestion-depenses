from django.contrib import admin

from .models import Budget, Categorie, Depense


@admin.register(Categorie)
class CategorieAdmin(admin.ModelAdmin):
    list_display = ('nom', 'couleur', 'utilisateur')
    list_filter = ('utilisateur',)
    search_fields = ('nom',)


@admin.register(Depense)
class DepenseAdmin(admin.ModelAdmin):
    list_display = ('date', 'montant', 'categorie', 'description', 'utilisateur')
    list_filter = ('categorie', 'utilisateur', 'date')
    search_fields = ('description', 'categorie__nom')
    date_hierarchy = 'date'  # navigation par année / mois / jour en haut de la liste


@admin.register(Budget)
class BudgetAdmin(admin.ModelAdmin):
    list_display = ('mois', 'categorie', 'montant', 'utilisateur')
    list_filter = ('categorie', 'utilisateur', 'mois')
    date_hierarchy = 'mois'
