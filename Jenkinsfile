
pipeline {
    agent any

    options {
        timestamps()
    }

    environment {
        MONGODB_TEST_URI = 'mongodb://127.0.0.1:27017/task_management_test'
        JWT_SECRET = 'ci-only-test-secret-not-for-production'
        FRONTEND_URL = 'http://localhost:5173'
    }

    stages {

        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Backend Tests') {
            steps {
                dir('backend') {
                    bat 'npm ci'
                    bat 'npm test'
                }
            }
        }

        stage('Frontend Build and Lint') {
            steps {
                dir('frontend') {
                    bat 'npm ci'
                    bat 'npm run lint'
                    bat 'npm run build'
                }
            }
        }

        stage('SonarQube Analysis') {
            steps {
                script {
                    def scannerHome = tool 'SonarScanner'

                    withSonarQubeEnv('TaskManagementSonarQube') {
                        bat "\"${scannerHome}\\bin\\sonar-scanner.bat\""
                    }
                }
            }
        }
    }

    post {
        success {
            echo 'All tests passed and SonarQube analysis completed!'
        }

        failure {
            echo 'Pipeline failed. Check the Console Output.'
        }
    }
}
