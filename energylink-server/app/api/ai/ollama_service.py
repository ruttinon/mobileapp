"""
Ollama Service for EnergyLink AI
Provides LLM-based analysis and local learning capabilities
"""
import os
import json
import time
import threading
import requests
from typing import List, Dict, Any, Optional
from datetime import datetime

class OllamaService:
    def __init__(self, base_url: str = "http://localhost:11434"):
        self.base_url = base_url
        self.model_name = "llama3" # Default model
        self.learning_enabled = False
        self.projects_root = None
        self._learning_thread = None
    
    def is_available(self) -> bool:
        """Check if Ollama server is running and accessible"""
        try:
            response = requests.get(f"{self.base_url}/api/tags", timeout=2)
            return response.status_code == 200
        except:
            return False
            
    def enable_learning(self, projects_root: str):
        """Start background learning process to analyze patterns in energy data"""
        self.projects_root = projects_root
        if self.learning_enabled:
            return
            
        self.learning_enabled = True
        self._learning_thread = threading.Thread(target=self._learning_loop, daemon=True)
        self._learning_thread.start()
        
    def _learning_loop(self):
        """Background loop to periodically analyze project data and update local knowledge"""
        print("[AI] Learning loop started")
        while self.learning_enabled:
            try:
                if self.projects_root and os.path.exists(self.projects_root):
                    for project_id in os.listdir(self.projects_root):
                        project_path = os.path.join(self.projects_root, project_id)
                        if os.path.isdir(project_path):
                            self._analyze_project_data(project_id)
                
                # Run learning every 6 hours
                time.sleep(6 * 3600)
            except Exception as e:
                print(f"[AI] Learning error: {e}")
                time.sleep(300) # Wait 5 mins on error
                
    def _analyze_project_data(self, project_id: str):
        """Extract insights from project data files (Excel/JSON/SQLite)"""
        # Placeholder for actual data analysis logic
        # For now, just simulated learning
        print(f"[AI] Learning from project: {project_id}")
        
    def generate_response(self, prompt: str, context: str = "", project_id: str = None, 
                         session_id: str = None) -> str:
        """Generate response using Ollama LLM"""
        if not self.is_available():
            # Fallback to simple rule-based AI if Ollama is not available
            from .simple_ai_service import simple_ai_service
            return simple_ai_service.generate_response(prompt, context, project_id, session_id)
            
        try:
            full_prompt = f"Context: {context}\n\nUser Question: {prompt}"
            response = requests.post(
                f"{self.base_url}/api/generate",
                json={
                    "model": self.model_name,
                    "prompt": full_prompt,
                    "stream": False
                },
                timeout=30
            )
            
            if response.status_code == 200:
                return response.json().get("response", "I'm sorry, I couldn't process that.")
            return "Ollama API error."
        except Exception as e:
            return f"Error connecting to Ollama: {e}"

# Global instance
ollama_service = OllamaService()
