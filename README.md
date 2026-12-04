# AI-Powered Product Feedback Intelligence System

An AI-powered web application designed to analyse customer product reviews using Natural Language Processing (NLP) and Machine Learning. The system aims to identify emotions expressed in customer feedback and combine the analysis with customer-provided product ratings to provide meaningful insights into customer experiences.

## Project Overview

Online platforms receive large amounts of customer reviews and ratings. Manually analysing this feedback can be time-consuming and makes it difficult to identify customer opinions and emotional patterns.

This project aims to simplify feedback analysis by processing written reviews through an AI-based emotion detection model and presenting the results in an understandable format.

## Key Features

- **Product Selection:** Allows users to select a product before submitting feedback.
- **Review Submission:** Enables customers to submit written product reviews.
- **Star Rating:** Allows customers to provide ratings from 1 to 5 stars.
- **Emotion Detection:** Uses a deep learning model to classify reviews into six emotion categories:
  - Joy
  - Sadness
  - Love
  - Anger
  - Fear
  - Surprise
- **Feedback Analysis:** Processes customer reviews to generate analysis results.
- **Result Visualisation:** Presents feedback information through an application interface and dashboard.

## Technology Stack

| Technology | Purpose |
|---|---|
| Python | Backend and machine learning |
| TensorFlow / Keras | Emotion detection model |
| FastAPI | Backend API services |
| JavaScript / TypeScript | Application development |
| Node.js | Application development environment |
| NLP | Text preprocessing and analysis |

## System Workflow

1. The customer selects a product.
2. The customer enters a written review and submits a star rating.
3. The review text is cleaned and preprocessed.
4. The processed text is passed to the emotion detection model.
5. The model predicts the emotion expressed in the review.
6. The results are presented through the application interface.

## Installation and Setup

### Prerequisites

Install the following before running the project:

- Python
- Node.js and npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/MehakShashoo/MDC-Project---Powered-Product-Feedback-Intelligence-System.git
