from django.shortcuts import render
from rest_framework import generics, permissions

from .models import Feedback
from .serializers import FeedbackSerializer

# Create your views here.

class FeedbackCreateView(generics.CreateAPIView):
    queryset = Feedback.objects.all()
    serializer_class = FeedbackSerializer
    permission_classes = [permissions.IsAuthenticated]
