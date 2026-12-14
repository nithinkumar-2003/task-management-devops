
pipeline {
    agent {
        node {
            label 'built-in'
            customWorkspace 'D:/JenkinsWorkspaces/Task-Management-DevOps-CI'
        }
    }

    options {
        timestamps()
        disableConcurrentBuilds()
    }

    environment {
        MONGODB_TEST_URI = 'mongodb://127.0.0.1:27017/task_management_test'
        JWT_SECRET = 'ci-only-test-secret-not-for-production'
        FRONTEND_URL = 'http://localhost:5173'
    }

    stages {

        stage('Backend Tests') {
            steps {
                dir('backend') {
                    bat 'npm ci --cache "D:/npm-cache"'
                    bat 'npm test'
                }
            }
        }

        stage('Frontend Lint and Build') {
            steps {
                dir('frontend') {
                    bat 'npm ci --cache "D:/npm-cache"'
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
            echo 'Tests, builds and SonarQube analysis completed!'
        }

        failure {
            echo 'Pipeline failed. Check Console Output.'
        }
    }
}
