pipeline {
    
    agent any

    tools {
        // Node 24+: the API tests use node --test-global-setup, and package.json "engines" and
        // api/Dockerfile (node:24-alpine) both expect 24. The name must match a NodeJS
        // installation in Manage Jenkins > Tools.
        nodejs("Node 24")
    }

    environment {
        SERVER_IP    = credentials('SERVER_IP')
        IMAGE_NAME   = 'johnogama19/chess-snap-backend'
        IMAGE_TAG    = "${BUILD_NUMBER}"
        PROJECT_PATH = '/home/jogama/projects/chess-snap'
    }

    stages {

        stage('Github Clone') {
            steps {
                checkout scmGit(
                    branches: [[name: '*/main']],
                    extensions: [],
                    userRemoteConfigs: [[
                        credentialsId: 'JENKINS_GITHUB_PRIVATE_KEY',
                        url: 'git@github.com:JohnOGama/chess-snap.git'
                    ]]
                )
            }
        }

        stage('Install Dependencies + Build') {
            steps {
                // npm workspaces: the only package-lock.json is at the repo root.
                sh 'npm ci -w api'
                sh 'npm run build -w api'
            }
        }

        stage('Server Testing') {
            steps {
                sh 'npm run test -w api'
            }
        }

        stage('Copy Docker compose and Nginx') {
            steps {
                withCredentials([sshUserPrivateKey(
                    credentialsId: 'UBUNTU_SERVER_SSH_KEY',
                    keyFileVariable: 'UBUNTU_SSH_KEY',
                    usernameVariable: 'UBUNTU_USERNAME'
                )]) {
                    sh '''
                        # Everything lives under the project folder so it never
                        # collides with another project's deploy-docker.sh.
                        ssh -i "$UBUNTU_SSH_KEY" \
                            "$UBUNTU_USERNAME@$SERVER_IP" \
                            "mkdir -p $PROJECT_PATH/scripts $PROJECT_PATH/temp"

                        scp -i "$UBUNTU_SSH_KEY" \
                            ./api/server/scripts/deploy-docker.sh \
                            "$UBUNTU_USERNAME@$SERVER_IP:$PROJECT_PATH/scripts/"

                        ssh -i "$UBUNTU_SSH_KEY" \
                            "$UBUNTU_USERNAME@$SERVER_IP" \
                            "chmod +x $PROJECT_PATH/scripts/deploy-docker.sh"

                        scp -i "$UBUNTU_SSH_KEY" \
                            ./api/server/docker/docker-compose.yml \
                            "$UBUNTU_USERNAME@$SERVER_IP:$PROJECT_PATH"

                        scp -i "$UBUNTU_SSH_KEY" \
                            ./api/server/nginx/chess-snap-production.conf \
                            ./api/server/nginx/chess-snap-staging.conf \
                            "$UBUNTU_USERNAME@$SERVER_IP:$PROJECT_PATH/temp"

                        ssh -i "$UBUNTU_SSH_KEY" \
                            "$UBUNTU_USERNAME@$SERVER_IP" \
                            "sudo mv $PROJECT_PATH/temp/chess-snap-production.conf /etc/nginx/sites-available/chess-snap-production && \
                            sudo mv $PROJECT_PATH/temp/chess-snap-staging.conf /etc/nginx/sites-available/chess-snap-staging && \
                            sudo ln -sfn /etc/nginx/sites-available/chess-snap-production /etc/nginx/sites-enabled/chess-snap-production && \
                            sudo ln -sfn /etc/nginx/sites-available/chess-snap-staging /etc/nginx/sites-enabled/chess-snap-staging && \
                            sudo nginx -t && \
                            sudo systemctl reload nginx"
                    '''
                }
            }
        }

        stage('Login to Docker') {
            steps {
                withCredentials([usernamePassword(
                    credentialsId: 'DOCKER_HUB_CREDS',
                    passwordVariable: 'DOCKER_PSW',
                    usernameVariable: 'DOCKER_USR'
                )]) {
                    sh 'echo "$DOCKER_PSW" | docker login -u "$DOCKER_USR" --password-stdin'
                }
            }
        }

        stage('Docker Build + Push') {
            steps {
                // Built from the repo root so the image gets the root package-lock.json.
                sh '''
                    DOCKER_BUILDKIT=1 docker build -f api/Dockerfile -t $IMAGE_NAME:$IMAGE_TAG .
                    docker push $IMAGE_NAME:$IMAGE_TAG
                '''
            }
        }

        stage('Nginx revalidate') {
            steps {
                withCredentials([sshUserPrivateKey(
                    credentialsId: 'UBUNTU_SERVER_SSH_KEY',
                    keyFileVariable: 'UBUNTU_SSH_KEY',
                    usernameVariable: 'UBUNTU_USERNAME'
                )]) {
                    sh '''
                        ssh -i "$UBUNTU_SSH_KEY" "$UBUNTU_USERNAME@$SERVER_IP" \
                            "sudo nginx -t && sudo systemctl reload nginx"
                    '''
                }
            }
        }

        stage('SSH To Server + Docker Pull') {
            steps {
                withCredentials([sshUserPrivateKey(
                    credentialsId: 'UBUNTU_SERVER_SSH_KEY',
                    keyFileVariable: 'UBUNTU_SSH_KEY',
                    usernameVariable: 'UBUNTU_USERNAME'
                )]) {
                    sh '''
                        ssh -i "$UBUNTU_SSH_KEY" "$UBUNTU_USERNAME@$SERVER_IP" \
                            "IMAGE_TAG=$IMAGE_TAG $PROJECT_PATH/scripts/deploy-docker.sh"
                    '''
                }
            }
        }
    }

    post {
        always  { echo '===== Pipeline Finished ====='; sh 'docker logout' }
        success { echo '===== Pipeline Successful =====' }
        failure { echo '===== Pipeline Failed =====' }
        cleanup { echo '===== Cleaning Jenkins Workspace ====='; deleteDir() }
    }
}
