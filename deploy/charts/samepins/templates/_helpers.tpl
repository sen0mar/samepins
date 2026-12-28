{{/* Labels of one component: include with (dict "root" $ "component" "api"). */}}
{{- define "samepins.labels" -}}
{{ include "samepins.selector" . }}
app.kubernetes.io/part-of: samepins
app.kubernetes.io/version: {{ .root.Chart.AppVersion | quote }}
{{- end }}

{{- define "samepins.selector" -}}
app.kubernetes.io/name: {{ .component }}
app.kubernetes.io/instance: {{ .root.Release.Name }}
{{- end }}

{{/* Pod Security "restricted" (docs/infra/security.md "Kubernetes"): the images' node user. */}}
{{- define "samepins.podSecurity" -}}
automountServiceAccountToken: false
enableServiceLinks: false
securityContext:
  runAsNonRoot: true
  runAsUser: 1000
  runAsGroup: 1000
  seccompProfile:
    type: RuntimeDefault
{{- end }}

{{- define "samepins.containerSecurity" -}}
securityContext:
  allowPrivilegeEscalation: false
  readOnlyRootFilesystem: true
  capabilities:
    drop: [ALL]
{{- end }}

{{- define "samepins.image" -}}
image: {{ .image.repository }}:{{ .image.tag }}
imagePullPolicy: {{ .root.Values.images.pullPolicy }}
{{- end }}

{{/* An env var from the database Secret: (dict "root" $ "name" "DATABASE_URL" "key" "app-url"). */}}
{{- define "samepins.dbSecretEnv" -}}
- name: {{ .name }}
  valueFrom:
    secretKeyRef:
      name: {{ .root.Values.database.existingSecret }}
      key: {{ .key }}
{{- end }}

{{/* Where errors go, and the release they belong to: the image's tag without its checksum. (dict "root" $ "image" .Values.images.api) */}}
{{- define "samepins.sentryEnv" -}}
{{- with .root.Values.sentry.dsn }}
- name: SENTRY_DSN
  value: {{ . | quote }}
- name: RELEASE
  value: {{ $.image.tag | toString | splitList "@" | first | quote }}
{{- end }}
{{- end }}

{{/*
A Job that Helm runs around a release: one program of the API image, a few tries, then it counts as
failed. It stays until the next one, for its logs.
(dict "root" $ "name" … "entry" "x.js" "hook" "post-upgrade" "weight" 0 "env" "…YAML…"), and:
"podLabels" (dict …); "retries" 0, if the program tries again by itself; "awsRole" "arn:…", whose service account has the Job's name.
*/}}
{{- define "samepins.job" -}}
{{- $job := dict "root" .root "component" .name -}}
apiVersion: batch/v1
kind: Job
metadata:
  name: {{ .name }}
  labels: {{- include "samepins.labels" $job | nindent 4 }}
  annotations:
    helm.sh/hook: {{ .hook }}
    helm.sh/hook-weight: {{ .weight | quote }}
    helm.sh/hook-delete-policy: before-hook-creation
spec:
  backoffLimit: {{ hasKey . "retries" | ternary .retries 2 }}
  activeDeadlineSeconds: 300
  template:
    metadata:
      labels:
        {{- include "samepins.labels" $job | nindent 8 }}
        {{- with .podLabels }}
        {{- toYaml . | nindent 8 }}
        {{- end }}
    spec:
      {{- include "samepins.podSecurity" . | nindent 6 }}
      {{- if .awsRole }}
      serviceAccountName: {{ .name }}
      {{- end }}
      restartPolicy: Never
      containers:
        - name: {{ .name }}
          {{- include "samepins.image" (dict "root" .root "image" .root.Values.images.api) | nindent 10 }}
          {{- include "samepins.containerSecurity" . | nindent 10 }}
          command: [node, --enable-source-maps, dist/{{ .entry }}]
          env:
            {{- .env | nindent 12 }}
            {{- if .awsRole }}
            - { name: AWS_REGION, value: eu-west-1 }
            - { name: AWS_ROLE_ARN, value: {{ .awsRole | quote }} }
            - { name: AWS_WEB_IDENTITY_TOKEN_FILE, value: /var/run/secrets/aws/token }
            {{- end }}
          resources: {{- toYaml .root.Values.jobs.resources | nindent 12 }}
          {{- if .awsRole }}
          volumeMounts:
            - { name: aws-token, mountPath: /var/run/secrets/aws, readOnly: true }
          {{- end }}
      {{- if .awsRole }}
      # How a pod gets an AWS role: deploy/flux/README.md.
      volumes:
        - name: aws-token
          projected:
            sources:
              - serviceAccountToken: { path: token, audience: sts.amazonaws.com, expirationSeconds: 3600 }
      {{- end }}
{{- end }}

{{/* Out to the internet on 443, never to a private address (the cluster's controls, the server). */}}
{{- define "samepins.internetEgress" -}}
- to:
    - ipBlock:
        cidr: 0.0.0.0/0
        except: [10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, 169.254.0.0/16]
  ports: [{ port: 443 }]
{{- end }}
