from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import serializers

from .models import Budget, Categorie, Depense

# Catégories créées automatiquement pour chaque nouvel utilisateur (nom, couleur).
# Couleurs dans un ordre vérifié : bien distinctes côte à côte dans les graphiques,
# y compris pour les personnes daltoniennes.
CATEGORIES_PAR_DEFAUT = [
    ('Alimentation', '#257de0'),  # bleu
    ('Transport', '#f47230'),     # orange
    ('Logement', '#00b894'),      # turquoise
    ('Santé', '#f2a600'),         # jaune
    ('Loisirs', '#ee7fac'),       # rose
    ('Éducation', '#008a17'),     # vert
    ('Autres', '#6a4ce2'),        # violet
]


class UtilisateurSerializer(serializers.ModelSerializer):
    """Informations de l'utilisateur (sans le mot de passe). Seul l'email est modifiable."""

    email = serializers.EmailField(required=True)

    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'date_joined')
        read_only_fields = ('id', 'username', 'date_joined')

    def validate_email(self, value):
        # Email unique (sans tenir compte des majuscules), en ignorant l'utilisateur lui-même
        if User.objects.filter(email__iexact=value).exclude(pk=self.instance.pk).exists():
            raise serializers.ValidationError('Un compte existe déjà avec cet email.')
        return value.lower()


class ChangerMotDePasseSerializer(serializers.Serializer):
    """Vérifie l'ancien mot de passe et la solidité du nouveau."""

    ancien_mot_de_passe = serializers.CharField(write_only=True)
    nouveau_mot_de_passe = serializers.CharField(write_only=True)

    def validate_ancien_mot_de_passe(self, value):
        if not self.context['request'].user.check_password(value):
            raise serializers.ValidationError('Mot de passe actuel incorrect.')
        return value

    def validate(self, attrs):
        if attrs['ancien_mot_de_passe'] == attrs['nouveau_mot_de_passe']:
            raise serializers.ValidationError(
                {'nouveau_mot_de_passe': 'Le nouveau mot de passe doit être différent de l’actuel.'}
            )
        try:
            validate_password(attrs['nouveau_mot_de_passe'], user=self.context['request'].user)
        except DjangoValidationError as erreur:
            raise serializers.ValidationError({'nouveau_mot_de_passe': list(erreur.messages)})
        return attrs


class InscriptionSerializer(serializers.ModelSerializer):
    """Valide les données d'inscription et crée l'utilisateur."""

    email = serializers.EmailField(required=True)
    # write_only : le mot de passe n'est jamais renvoyé dans la réponse
    password = serializers.CharField(write_only=True, style={'input_type': 'password'})

    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'password')

    def validate_email(self, value):
        # Email unique, sans tenir compte des majuscules
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError('Un compte existe déjà avec cet email.')
        return value.lower()

    def validate(self, attrs):
        # Applique les règles de Django (longueur minimale, mot de passe trop courant...)
        utilisateur = User(username=attrs.get('username'), email=attrs.get('email'))
        try:
            validate_password(attrs['password'], user=utilisateur)
        except DjangoValidationError as erreur:
            # Rattache les erreurs au champ "password" (affichées sous ce champ côté frontend)
            raise serializers.ValidationError({'password': list(erreur.messages)})
        return attrs

    def create(self, validated_data):
        # transaction.atomic : si une étape échoue, rien n'est enregistré
        with transaction.atomic():
            # create_user chiffre (hache) le mot de passe
            utilisateur = User.objects.create_user(**validated_data)
            Categorie.objects.bulk_create([
                Categorie(utilisateur=utilisateur, nom=nom, couleur=couleur)
                for nom, couleur in CATEGORIES_PAR_DEFAUT
            ])
        return utilisateur


# ---------------------------------------------------------------------------
# Données de l'utilisateur : catégories, dépenses, budgets
# ---------------------------------------------------------------------------

def verifier_montant(value):
    """Le montant doit être strictement positif."""
    if value <= 0:
        raise serializers.ValidationError('Le montant doit être supérieur à 0.')
    return value


def verifier_categorie(serializer, categorie):
    """La catégorie doit appartenir à l'utilisateur connecté."""
    if categorie is not None and categorie.utilisateur != serializer.context['request'].user:
        raise serializers.ValidationError("Cette catégorie n'existe pas.")
    return categorie


class CategorieSerializer(serializers.ModelSerializer):
    # Nombre de dépenses de la catégorie (une catégorie utilisée ne peut pas être supprimée)
    nb_depenses = serializers.SerializerMethodField()

    class Meta:
        model = Categorie
        fields = ('id', 'nom', 'couleur', 'nb_depenses')

    def get_nb_depenses(self, obj):
        # Valeur calculée par la requête de la liste (annotate) ; sinon on compte
        if hasattr(obj, 'nb_depenses'):
            return obj.nb_depenses
        return obj.depenses.count()

    def validate_nom(self, value):
        # Pas deux catégories du même nom pour un utilisateur (sans tenir compte des majuscules)
        user = self.context['request'].user
        existantes = Categorie.objects.filter(utilisateur=user, nom__iexact=value)
        if self.instance:  # en modification, on ignore la catégorie elle-même
            existantes = existantes.exclude(pk=self.instance.pk)
        if existantes.exists():
            raise serializers.ValidationError('Vous avez déjà une catégorie avec ce nom.')
        return value


class DepenseSerializer(serializers.ModelSerializer):
    # Infos de la catégorie en lecture seule, pratiques pour l'affichage côté frontend
    categorie_nom = serializers.CharField(source='categorie.nom', read_only=True)
    categorie_couleur = serializers.CharField(source='categorie.couleur', read_only=True)

    class Meta:
        model = Depense
        fields = (
            'id', 'categorie', 'categorie_nom', 'categorie_couleur',
            'montant', 'date', 'description',
        )

    def validate_montant(self, value):
        return verifier_montant(value)

    def validate_categorie(self, value):
        return verifier_categorie(self, value)


class BudgetSerializer(serializers.ModelSerializer):
    categorie_nom = serializers.CharField(source='categorie.nom', read_only=True, default=None)

    class Meta:
        model = Budget
        fields = ('id', 'categorie', 'categorie_nom', 'montant', 'mois')
        # categorie est optionnelle : absente ou null = budget global du mois
        extra_kwargs = {'categorie': {'required': False, 'allow_null': True}}

    def validate_montant(self, value):
        return verifier_montant(value)

    def validate_categorie(self, value):
        return verifier_categorie(self, value)

    def validate_mois(self, value):
        return value.replace(day=1)  # on garde toujours le 1er du mois

    def validate(self, attrs):
        # Un seul budget par catégorie (ou global) et par mois.
        # Vérifié ici car MySQL n'empêche pas les doublons quand la catégorie est vide.
        categorie = attrs.get('categorie', getattr(self.instance, 'categorie', None))
        mois = attrs.get('mois', getattr(self.instance, 'mois', None))
        doublons = Budget.objects.filter(
            utilisateur=self.context['request'].user, categorie=categorie, mois=mois
        )
        if self.instance:
            doublons = doublons.exclude(pk=self.instance.pk)
        if doublons.exists():
            raise serializers.ValidationError('Un budget existe déjà pour ce mois et cette catégorie.')
        return attrs
